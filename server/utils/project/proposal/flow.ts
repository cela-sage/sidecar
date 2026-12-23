import { randomUUID } from "node:crypto";
import { basename } from "node:path";
import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import { errorText } from "../../../../lib/text.ts";
import type { FolderRead, ProjectProposal, ProposedDomain, ProposedTeam } from "../../../../shared/types/project.ts";
import type { Project, TaskFile } from "../../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import * as Events from "../../../db/events.ts";
import { ProjectEdit } from "../edit.ts";
import { RuleDraft } from "../../rule/draft.ts";
import { RuleStacks } from "../../rule/stack.ts";
import { Domains } from "../domain.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { DomainProposal, type DomainLine, type ProjectLine, type TeamLine } from "./propose.ts";
import { FolderReader } from "./read.ts";

const Asked = z.object({ folders: z.array(ProjectEdit.Path).min(1).max(64) });
const Current = z
  .array(
    z.object({
      name: z.string(),
      note: z.string().default(""),
      teams: z.array(z.object({ name: z.string(), note: z.string().default("") })).default([]),
    }),
  )
  .max(16);
const Told = z.object({ told: z.string().trim().min(1).max(4000), current: Current });

type Asked = z.infer<typeof Asked>;

const CONCURRENT_READS = 3;
const WORKSTREAM = "#";

const jobs = new Map<string, ProjectProposal>();
const runs = new Map<string, AbortController>();

const told = ({ id }: ProjectProposal): void => {
  if (jobs.has(id)) Events.publish({ topic: "proposal.changed", key: "", data: { id } });
};

const waiting = (path: string): FolderRead => ({ path, name: basename(path), state: "waiting", files: 0 });

const workstreamRead = ({ slug, title }: TaskFile): FolderRead => ({
  path: `${WORKSTREAM}${slug}`,
  name: title,
  state: "waiting",
  files: 0,
});

const isWorkstream = ({ path }: FolderRead): boolean => path.startsWith(WORKSTREAM);

const isSameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

const sourcesFor = async (job: ProjectProposal, read: FolderRead): ReturnType<typeof FolderReader.sourcesOf> => {
  if (!isWorkstream(read)) return FolderReader.sourcesOf(read.path);
  const slug = read.path.slice(WORKSTREAM.length);
  const home = job.teams.find((one) => one.slug === slug)?.home;
  const domain = home && job.project ? Domains.named(job.project, home) : undefined;
  return FolderReader.workstreamSources(slug, [slug, ...(domain ? [domain.slug] : [])]);
};

interface ReadOneOptions {
  job: ProjectProposal;
  read: FolderRead;
  signal: AbortSignal;
}

const readOne = async ({ job, read, signal }: ReadOneOptions): Promise<void> => {
  read.state = "reading";
  told(job);
  const sources = await sourcesFor(job, read).catch(() => []);
  for (const { file } of sources) {
    read.file = file;
    told(job);
  }
  read.files = sources.filter(({ file }) => file !== "git log").length;
  if (!sources.length) {
    read.state = "read";
    read.digest = "Nothing to read here";
    return told(job);
  }
  const digested = await FolderReader.digestOf(sources, signal).catch((error: unknown) => {
    if (!signal.aborted) console.error(`[proposal] reading ${read.path}`, error);
    return undefined;
  });
  if (signal.aborted) return;
  read.state = digested ? "read" : "failed";
  if (digested) Object.assign(read, digested);
  told(job);
};

const readAll = async (job: ProjectProposal, signal: AbortSignal): Promise<void> => {
  const pending = job.reads.filter((one) => one.state !== "read");
  const worker = async (): Promise<void> => {
    for (let next = pending.shift(); next; next = pending.shift()) {
      if (signal.aborted) return;
      await readOne({ job, read: next, signal });
    }
  };
  await Promise.all(Array.from({ length: CONCURRENT_READS }, worker));
};

const scopeOf = (scope: string): string | undefined => {
  const { text } = RuleDraft.fitted(RuleDraft.parsed(scope));
  return text.trim() ? text : undefined;
};

const landProject = (job: ProjectProposal, { summary, scope }: ProjectLine): void => {
  if (summary) job.summary = summary;
  const drafted = RuleDraft.fitted(RuleDraft.parsed(scope));
  job.rule = drafted.text.trim() ? { state: "drafted", ...drafted } : { state: "none" };
  told(job);
};

const landDomain = (job: ProjectProposal, { domain: name, emoji, note, folders, scope }: DomainLine): void => {
  const known = job.domains.find((one) => isSameName(one.name, name));
  const isOpen = !job.domains.some((one) => one.word);
  if (!known && !isOpen) return;
  const written = { folders, ...(emoji ? { emoji } : {}), ...(scopeOf(scope) ? { scope: scopeOf(scope) } : {}) };
  if (known) Object.assign(known, written, known.note ? {} : { note });
  else job.domains.push({ name, note, ...written });
  told(job);
};

const newTeam = (job: ProjectProposal, { team: title, home, note, scope }: TeamLine): void => {
  const domain = home ? job.domains.find((one) => isSameName(one.name, home)) : undefined;
  if (!domain || job.teams.some((one) => isSameName(one.title, title) && one.home === domain.name)) return;
  const written = scopeOf(scope);
  job.teams.push({
    slug: title,
    title,
    isStray: false,
    home: domain.name,
    note,
    isNew: true,
    ...(written ? { scope: written } : {}),
  });
  told(job);
};

const landTeam = (job: ProjectProposal, line: TeamLine): void => {
  const { team: slug, home, scope } = line;
  const team = job.teams.find((one) => one.slug === slug);
  if (!team && !job.project) return newTeam(job, line);
  if (!team) return;
  const domain = home ? job.domains.find((one) => isSameName(one.name, home)) : undefined;
  if (team.isStray && domain) team.home = domain.name;
  const written = scopeOf(scope);
  if (written) team.scope = written;
  told(job);
};

const keptDomain = ({ scope: _scope, emoji: _emoji, ...kept }: ProposedDomain): ProposedDomain => kept;

const keptTeam = ({ scope: _scope, home, ...kept }: ProposedTeam): ProposedTeam => ({
  ...kept,
  ...(home && !kept.isStray ? { home } : {}),
});

const foldersOf = ({ reads }: ProjectProposal): string[] =>
  reads.filter((one) => !isWorkstream(one)).map(({ path }) => path);

const propose = async (job: ProjectProposal, signal: AbortSignal): Promise<void> => {
  job.phase = "proposing";
  delete job.failure;
  job.domains = job.domains.filter((one) => one.word).map(keptDomain);
  job.teams = job.teams.filter((one) => !one.isNew).map(keptTeam);
  job.rule = { state: "drafting" };
  told(job);
  await DomainProposal.run({
    reads: job.reads,
    files: FolderReader.filesOf(foldersOf(job)),
    domains: job.domains,
    teams: job.teams,
    ...(job.ask ? { ask: job.ask } : {}),
    signal,
    onProject: (line) => landProject(job, line),
    onDomain: (line) => landDomain(job, line),
    onTeam: (line) => landTeam(job, line),
  });
  if (job.rule.state === "drafting") job.rule = { state: "none" };
  job.phase = "ready";
};

const failed = (job: ProjectProposal, error: unknown): void => {
  console.error(`[proposal] ${job.id}`, error);
  job.phase = "failed";
  job.failure = errorText(error);
  job.rule = { state: "failed", failure: job.failure };
};

const run = async (job: ProjectProposal, signal: AbortSignal): Promise<void> => {
  const startedAt = Date.now();
  job.phase = "reading";
  told(job);
  await readAll(job, signal);
  if (signal.aborted) return;
  job.readMs ??= Date.now() - startedAt;
  if (!job.reads.some((one) => one.state === "read")) throw new Error("No folder could be read");
  await propose(job, signal);
};

// A run that another one replaces stops there, so an ask or a folder never waits for the last one to finish.
const launched = (job: ProjectProposal): void => {
  runs.get(job.id)?.abort();
  const stopper = new AbortController();
  const { signal } = stopper;
  runs.set(job.id, stopper);
  void run(job, signal)
    .catch((error: unknown) => signal.aborted || failed(job, error))
    .finally(() => told(job));
};

const stop = (id: string): void => {
  runs.get(id)?.abort();
  runs.delete(id);
  jobs.delete(id);
};

const created = (fields: Pick<ProjectProposal, "reads"> & Partial<ProjectProposal>): ProjectProposal => {
  const job: ProjectProposal = {
    id: randomUUID(),
    phase: "reading",
    domains: [],
    teams: [],
    rule: { state: "drafting" },
    seatChars: RuleStacks.fixedChars(),
    ...fields,
  };
  jobs.set(job.id, job);
  launched(job);
  return job;
};

const start = ({ folders }: Asked): ProjectProposal => created({ reads: folders.map(waiting) });

const keptDomainOf = ({ title, description, task }: TaskFile): ProposedDomain => ({
  name: title,
  note: description ?? "",
  folders: [],
  ...(task.domain ? { word: task.domain } : {}),
});

const teamsOf = (key: string): TaskFile[] =>
  TaskFiles.all().filter(
    ({ task }) => task.project === key && Workstreams.isPermanent(task) && !Workstreams.isArchived(task.state),
  );

const keptTeamOf = (key: string, { slug, title, task }: TaskFile): ProposedTeam => {
  const home = task.domain ? Domains.named(key, task.domain)?.title : undefined;
  return { slug, title, isStray: !home, ...(home ? { home } : {}) };
};

const onboard = ({ key, folders }: Project): ProjectProposal => {
  const domains = Domains.all(key);
  const teams = teamsOf(key);
  return created({
    project: key,
    reads: [...folders.map(waiting), ...domains.map(workstreamRead), ...teams.map(workstreamRead)],
    domains: domains.map(keptDomainOf),
    teams: teams.map((one) => keptTeamOf(key, one)),
  });
};

const of = (id: string): ProjectProposal => {
  const job = jobs.get(id);
  if (job) return job;
  throw new Refusal(`no proposal ${id}, because Sidecar restarted since it read your folders`, 2);
};

const readsOf = (id: string): FolderRead[] => jobs.get(id)?.reads ?? [];

const isRunning = ({ phase }: ProjectProposal): boolean => phase === "reading" || phase === "proposing";

const retry = (id: string): ProjectProposal => {
  const job = of(id);
  if (isRunning(job)) return job;
  job.isRetry = true;
  launched(job);
  return job;
};

const readAgain = (id: string, { folders }: Asked): ProjectProposal => {
  const job = of(id);
  const kept = new Map(job.reads.map((one) => [one.path, one]));
  job.reads = [...folders.map((path) => kept.get(path) ?? waiting(path)), ...job.reads.filter(isWorkstream)];
  delete job.readMs;
  delete job.isRetry;
  delete job.ask;
  launched(job);
  return job;
};

const ask = (id: string, asked: z.infer<typeof Told>): ProjectProposal => {
  const job = of(id);
  const last = isRunning(job) ? job.ask?.told : undefined;
  job.ask = { ...asked, told: last ? `${last}\n${asked.told}` : asked.told };
  delete job.isRetry;
  launched(job);
  return job;
};

export const ProjectProposals = { Asked, Current, Told, ask, of, onboard, readAgain, readsOf, retry, start, stop };
