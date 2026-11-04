import { execFile } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { SessionLane, SessionStatus } from "../../../shared/types/session.ts";
import { readTextSafe } from "../../../lib/files.ts";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import { Moves } from "./moves.ts";
import { isAlive, statusOf } from "./registry.ts";
import { isKey, isSessionId, jobsHome, keyOf, registryHome } from "./paths.ts";

// A clear moves the key to the new session id, while `claude stop`, `rm` and `attach` take only the job's own id.
export interface JobEntry {
  key: string;
  job: string;
  id: string;
  cwd?: string;
  name?: string;
  detail?: string;
  lane: SessionLane;
  pid?: number;
  status?: SessionStatus;
  needs?: string;
  startedAt?: number;
  background?: boolean;
}

const LANES = ["review", "blocked", "working", "done"] as const;
// Longer than the sidecar's 5s poll, so one CLI run serves several polls.
const CACHE_MS = 15_000;
const CLI_TIMEOUT_MS = 10000;

const run = promisify(execFile);

let cache: { at: number; root: string; jobs: JobEntry[]; view?: Set<string> } | undefined;
let reading: Promise<JobEntry[]> | undefined;
let queued: Promise<JobEntry[]> | undefined;

function text(value: unknown): string | undefined {
  return typeof value === "string" && !!value.trim() ? value.trim() : undefined;
}

function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function lane(value: unknown): SessionLane["name"] {
  return LANES.find((one) => one === value) || "done";
}

export function jobStateOf(key: string): Record<string, unknown> | undefined {
  const raw = readTextSafe(join(jobsHome(), key, "state.json"));
  if (!raw) return undefined;
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

// A stopped job's line is just the word "stopped", which says nothing the lane does not.
function detailOf(record: Record<string, unknown> | undefined): string | undefined {
  const line = text(record?.detail);
  return line === record?.state ? undefined : line;
}

// A job's `sessionId` stays its first for good, and a clear moves only `resumeSessionId`, so with no process to ask this is where it is now.
const currentSession = (state: Record<string, unknown> | undefined, first: string): string =>
  text(state?.resumeSessionId) ?? first;

// A job that resumed another job's conversation shares its key, and only the one with a process can be stopped.
const oneByKey = (rows: JobEntry[]): JobEntry[] => {
  const byKey = new Map<string, JobEntry>();
  for (const row of rows) if (!byKey.get(row.key)?.pid) byKey.set(row.key, row);
  return [...byKey.values()];
};

// The installer keeps this symlink current; a Nitro process may not inherit a login shell's PATH.
export function claudeBinary(): string {
  const set = process.env.CLAUDE_BIN;
  if (set) return set;
  const installed = join(homedir(), ".local", "bin", "claude");
  return existsSync(installed) ? installed : "claude";
}

// Inherited CLAUDE* variables would make a session started from here a child of this process's own.
export function sessionEnv(): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE")));
}

async function fromCli(): Promise<JobEntry[] | undefined> {
  let raw: string;
  try {
    ({ stdout: raw } = await run(claudeBinary(), ["agents", "--json", "--all"], {
      encoding: "utf8",
      timeout: CLI_TIMEOUT_MS,
    }));
  } catch {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!Array.isArray(parsed)) return undefined;
  const out: JobEntry[] = [];
  for (const row of parsed) {
    if (typeof row !== "object" || !row) continue;
    const record = row as Record<string, unknown>;
    const listed = text(record.sessionId);
    const job = text(record.id);
    if (!listed || !job || !isKey(job)) continue;
    const state = jobStateOf(job);
    const pid = num(record.pid);
    const id = pid ? listed : currentSession(state, listed);
    if (!isSessionId(id)) continue;
    out.push({
      key: keyOf(id),
      job,
      id,
      cwd: text(record.cwd),
      name: text(record.name),
      // The CLI's JSON leaves out the job list's one-line status, so it comes off the state file.
      detail: detailOf(state),
      lane: { name: lane(record.state) },
      pid,
      status: statusOf(record.status),
      needs: text(state?.needs),
      startedAt: num(record.startedAt),
      background: record.kind === "background",
    });
  }
  return oneByKey(out);
}

function liveBySession(): Map<string, Record<string, unknown>> {
  const out = new Map<string, Record<string, unknown>>();
  let names: string[];
  try {
    names = readdirSync(registryHome());
  } catch {
    return out;
  }
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    const raw = readTextSafe(join(registryHome(), name));
    if (!raw) continue;
    try {
      const value = JSON.parse(raw);
      if (typeof value !== "object" || !value) continue;
      const record = value as Record<string, unknown>;
      const id = text(record.sessionId);
      if (id) out.set(id, record);
    } catch {
      continue;
    }
  }
  return out;
}

/* The CLI derives the lane from more than the file holds, so a job read straight off disk can
   disagree with what `claude agents` shows. Such a row is marked derived rather than passed off. */
const entryOnDisk = (name: string, live: Map<string, Record<string, unknown>>): JobEntry | undefined => {
  if (!isKey(name)) return undefined;
  const record = jobStateOf(name);
  if (!record) return undefined;
  const first = text(record.sessionId);
  if (!first || !isSessionId(first) || keyOf(first) !== name) return undefined;
  const id = currentSession(record, first);
  if (!isSessionId(id)) return undefined;
  const held = live.get(id);
  const pid = num(held?.pid);
  return {
    key: keyOf(id),
    job: name,
    id,
    cwd: text(record.cwd),
    name: text(record.name),
    detail: detailOf(record),
    lane: { name: lane(record.state), derived: true },
    pid: pid && isAlive(pid) ? pid : undefined,
    status: pid && isAlive(pid) ? statusOf(held?.status) : undefined,
    needs: text(record.needs),
    startedAt: num(held?.startedAt),
  };
};

function fromDisk(): JobEntry[] {
  let names: string[];
  try {
    names = readdirSync(jobsHome());
  } catch {
    return [];
  }
  const live = liveBySession();
  return oneByKey(names.flatMap((name) => entryOnDisk(name, live) ?? []));
}

// A job that started since the last CLI read is on disk before the list holds it, and reads as having no job until then.
export const jobOnDisk = (key: string): JobEntry | undefined => {
  if (!jobStateOf(key)) return undefined;
  const found = entryOnDisk(key, liveBySession());
  return found?.key === key ? found : undefined;
};

const heldBack = (list: JobEntry[]): JobEntry[] => {
  const held = Moves.holds();
  if (!held.size) return list;
  return list.map((one) => {
    const id = one.pid ? held.get(one.pid) : undefined;
    return id ? { ...one, id, key: keyOf(id) } : one;
  });
};

const readJobs = (): Promise<JobEntry[]> => {
  const root = configRoot();
  reading = fromCli()
    .then((found) => {
      const list = found ?? fromDisk();
      cache = { at: Date.now(), root, jobs: list, ...(found ? { view: new Set(found.map((one) => one.key)) } : {}) };
      return list;
    })
    .finally(() => (reading = undefined));
  return reading;
};

// A read in flight can predate what the caller just did, such as a stop, so a caller waits for the next read.
export async function refreshJobs(): Promise<JobEntry[]> {
  if (!reading) return heldBack(await readJobs());
  queued ??= reading.then(() => {
    queued = undefined;
    return readJobs();
  });
  return heldBack(await queued);
}

export function agentView(): Set<string> | undefined {
  return cache?.view;
}

// The CLI is a node process per run, so a poll gets the last read at once and a stale one refreshes behind it.
export function jobs(): JobEntry[] {
  const root = configRoot();
  if (cache?.root !== root) cache = { at: 0, root, jobs: fromDisk() };
  if (!reading && Date.now() - cache.at >= CACHE_MS) void readJobs();
  return heldBack(cache.jobs);
}

export const jobOf = (key: string): string => jobs().find((one) => one.key === key)?.job ?? key;
