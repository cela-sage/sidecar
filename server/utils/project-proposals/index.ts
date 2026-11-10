import { randomUUID } from "node:crypto";
import { basename } from "node:path";
import z from "zod";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { FolderRead, ProjectProposal } from "../../../shared/types/project-proposal.ts";
import * as Events from "../../db/events.ts";
import { ProjectEdit } from "../project-edit.ts";
import { RuleDraft } from "../rules/draft.ts";
import { RuleStacks } from "../rules/stack.ts";
import { FolderReader } from "./read.ts";
import { DomainProposal } from "./propose.ts";

const Asked = z.object({ folders: z.array(ProjectEdit.Path).min(1).max(64) });

type Asked = z.infer<typeof Asked>;

const CONCURRENT_READS = 3;

const jobs = new Map<string, ProjectProposal>();

const told = (job: ProjectProposal): void => Events.publish({ topic: "proposal.changed", key: "", data: { id: job.id } });

const waiting = (path: string): FolderRead => ({ path, name: basename(path), state: "waiting", files: 0 });

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const readOne = async (job: ProjectProposal, read: FolderRead): Promise<void> => {
  read.state = "reading";
  told(job);
  const sources = await FolderReader.sourcesOf(read.path).catch(() => []);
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
  const digested = await FolderReader.digestOf(sources).catch((error: unknown) => {
    console.error(`[proposal] reading ${read.path}`, error);
    return undefined;
  });
  read.state = digested ? "read" : "failed";
  if (digested) Object.assign(read, digested);
  told(job);
};

const readAll = async (job: ProjectProposal): Promise<void> => {
  const pending = job.reads.filter((one) => one.state !== "read");
  const worker = async (): Promise<void> => {
    for (let next = pending.shift(); next; next = pending.shift()) await readOne(job, next);
  };
  await Promise.all(Array.from({ length: CONCURRENT_READS }, worker));
};

const propose = async (job: ProjectProposal): Promise<void> => {
  job.phase = "proposing";
  job.domains = [];
  delete job.failure;
  told(job);
  await DomainProposal.run({
    reads: job.reads,
    onSummary: (summary) => {
      job.summary = summary;
      told(job);
    },
    onDomain: (domain) => {
      job.domains.push(domain);
      told(job);
    },
  });
  job.phase = "ready";
};

const failed = (job: ProjectProposal, error: unknown): void => {
  console.error(`[proposal] ${job.id}`, error);
  job.phase = "failed";
  job.failure = reasonOf(error);
};

const run = async (job: ProjectProposal): Promise<void> => {
  const startedAt = Date.now();
  job.phase = "reading";
  told(job);
  await readAll(job);
  job.readMs ??= Date.now() - startedAt;
  if (!job.reads.some((one) => one.state === "read")) throw new Error("No folder could be read");
  await propose(job);
};

const launched = (job: ProjectProposal): void => {
  void run(job)
    .catch((error: unknown) => failed(job, error))
    .finally(() => told(job));
};

const draftRule = (job: ProjectProposal, folders: string[]): void => {
  job.rule = { state: "drafting" };
  void RuleDraft.of(folders)
    .then(
      (drafted): ProjectProposal["rule"] => (drafted ? { state: "drafted", ...drafted } : { state: "none" }),
      (error: unknown): ProjectProposal["rule"] => ({ state: "failed", failure: reasonOf(error) }),
    )
    .then((rule) => {
      job.rule = rule;
      told(job);
    });
};

const start = ({ folders }: Asked): ProjectProposal => {
  const job: ProjectProposal = {
    id: randomUUID(),
    phase: "reading",
    reads: folders.map(waiting),
    domains: [],
    rule: { state: "drafting" },
    seatChars: RuleStacks.fixedChars(),
  };
  jobs.set(job.id, job);
  draftRule(job, folders);
  launched(job);
  return job;
};

const of = (id: string): ProjectProposal => {
  const job = jobs.get(id);
  if (job) return job;
  throw new Refusal(`no proposal ${id}, because the sidecar restarted since it read your folders`, 2);
};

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
  if (isRunning(job)) throw new Refusal("the proposal is still running, so read again when it is done", 2);
  const kept = new Map(job.reads.map((one) => [one.path, one]));
  job.reads = folders.map((path) => kept.get(path) ?? waiting(path));
  delete job.readMs;
  delete job.isRetry;
  draftRule(job, folders);
  launched(job);
  return job;
};

export const ProjectProposals = { Asked, of, readAgain, retry, start };
