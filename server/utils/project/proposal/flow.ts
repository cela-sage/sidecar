import { randomUUID } from "node:crypto";
import { basename } from "node:path";
import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import { errorText } from "../../../../lib/text.ts";
import type {
  ChartWay,
  FolderRead,
  ProjectProposal,
  ProposedDomain,
  ProposedTeam,
} from "../../../../shared/types/project.ts";
import type { Project, TaskFile } from "../../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import * as Events from "../../../db/events.ts";
import { ProjectEdit } from "../edit.ts";
import { Domains } from "../domain.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { ProjectLogo } from "../logo/index.ts";
import { ProjectLeadLooks } from "../../look/project-lead.ts";
import { PictureLook } from "../bench/look.ts";
import { ProposalLines } from "./land.ts";
import { DomainProposal } from "./propose.ts";
import { FolderReader } from "./read.ts";

const Current = z
  .array(
    z.object({
      name: z.string(),
      note: z.string().default(""),
      teams: z.array(z.object({ name: z.string(), note: z.string().default("") })).default([]),
    }),
  )
  .max(16);
const Gone = z.array(z.string()).max(64).default([]);
const Asked = z.object({ folders: z.array(ProjectEdit.Path).min(1).max(64) });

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
  delete read.failure;
  told(job);
  const sources = await sourcesFor(job, read).catch(() => []);
  for (const { file } of sources) {
    if (!file) continue;
    read.file = file;
    told(job);
  }
  read.files = sources.filter(({ file }) => file).length;
  if (!sources.length) {
    read.state = "read";
    read.digest = "Nothing to read here";
    return told(job);
  }
  const digested = await FolderReader.digestOf(sources, signal).catch((error: unknown) => {
    if (!signal.aborted) console.error(`[proposal] reading ${read.path}`, error);
    read.failure = errorText(error);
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

const foldersOf = ({ reads }: ProjectProposal): string[] =>
  reads.filter((one) => !isWorkstream(one)).map(({ path }) => path);

// It is not waited for, because a look through the folders outlasts the chart, and the name is asked for steps later.
const lookForPicture = async (job: ProjectProposal, signal: AbortSignal): Promise<void> => {
  const folders = foldersOf(job);
  const image = (await ProjectLogo.own(folders)) ?? (await PictureLook.find({ folders, reads: job.reads, signal }));
  if (signal.aborted) return;
  ProjectLeadLooks.prepare({ folders, name: job.face?.name ?? basename(folders[0] ?? ""), ...filled({ image }) });
  if (!image) return;
  ProposalLines.picture(job, image);
  told(job);
};

const drawn = (job: ProjectProposal, way = job.way): void => {
  if (way) job.way = way;
  if (job.rule.state === "drafting") job.rule = { state: "none" };
  job.phase = "ready";
};

const propose = async (job: ProjectProposal, signal: AbortSignal): Promise<void> => {
  job.phase = "proposing";
  delete job.failure;
  delete job.way;
  delete job.other;
  delete job.suggestions;
  job.domains = job.domains.filter((one) => one.word).map(ProposalLines.keptDomain);
  job.teams = job.teams.filter((one) => !one.isNew).map(ProposalLines.keptTeam);
  job.rule = { state: "drafting" };
  told(job);
  if (!job.project)
    void lookForPicture(job, signal).catch((error: unknown) => {
      if (!signal.aborted) console.error("[proposal] looking for the project's picture", error);
    });
  const heard =
    <Line>(land: (job: ProjectProposal, line: Line) => void) =>
    (line: Line): void => {
      land(job, line);
      told(job);
    };
  await DomainProposal.run({
    reads: job.reads,
    files: FolderReader.filesOf(foldersOf(job)),
    domains: job.domains,
    teams: job.teams,
    isNew: !job.project,
    signal,
    onProject: heard(ProposalLines.project),
    onDomain: heard(ProposalLines.domain),
    onTeam: heard(ProposalLines.team),
    onWay: heard<ChartWay>(drawn),
    onOther: heard(ProposalLines.other),
    onSuggestion: heard(ProposalLines.suggestion),
  });
  if (!signal.aborted) drawn(job);
};

// The chart is on screen before its last lines are written, so a run that stops among them has not failed.
const failed = (job: ProjectProposal, error: unknown): void => {
  console.error(`[proposal] ${job.id}`, error);
  if (job.phase === "ready") return;
  job.phase = "failed";
  job.failure = errorText(error);
  job.rule = { state: "failed", failure: job.failure };
};

const unread = ({ reads }: ProjectProposal): string =>
  ["No folder could be read", ...reads.flatMap(({ failure }) => failure ?? []).slice(0, 1)].join(". ");

const run = async (job: ProjectProposal, signal: AbortSignal): Promise<void> => {
  job.phase = "reading";
  told(job);
  await readAll(job, signal);
  if (signal.aborted) return;
  if (!job.reads.some((one) => one.state === "read")) throw new Error(unread(job));
  await propose(job, signal);
};

// A run that another one replaces stops there, so a folder never waits for the last one to finish.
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
  ...filled({ word: task.domain }),
});

const teamsOf = (key: string): TaskFile[] =>
  TaskFiles.all().filter(
    ({ task }) => task.project === key && Workstreams.isPermanent(task) && !Workstreams.isArchived(task.state),
  );

const keptTeamOf = (key: string, { slug, title, task }: TaskFile): ProposedTeam => {
  const home = task.domain ? Domains.named(key, task.domain)?.title : undefined;
  return { slug, title, isStray: !home, ...filled({ home }) };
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
  delete job.isRetry;
  launched(job);
  return job;
};

export const ProjectProposals = {
  Asked,
  Current,
  Gone,
  isRunning,
  of,
  onboard,
  readAgain,
  readsOf,
  retry,
  start,
  stop,
};
