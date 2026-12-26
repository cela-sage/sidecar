import { EventEmitter } from "node:events";
import { join } from "node:path";
import z from "zod";
import type { SessionLane, SessionStatus } from "../../../../shared/types/conversation/status.ts";
import { listDir, readJsonRecord } from "../../../../lib/file.ts";
import { configRoot } from "../../../../lib/sidecar/paths.ts";
import { Moves } from "./move.ts";
import { statusOf } from "./registry.ts";
import { isKey, isSessionId, jobsHome, keyOf, registryHome } from "./paths.ts";
import { Host } from "../../../../lib/claude.ts";
import { Json } from "../../../../lib/json.ts";
import { Processes } from "../../../../lib/processes.ts";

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
// Every list asks for the jobs, so one CLI run serves all that ask within it.
const CACHE_MS = 15_000;
const CLI_TIMEOUT_MS = 10000;
const Flags = z.array(z.string()).catch([]);

const listed = new EventEmitter<{ read: [] }>().setMaxListeners(0);
let due: NodeJS.Timeout | undefined;
let cache: { at: number; root: string; jobs: JobEntry[]; view?: Set<string> } | undefined;
let reading: Promise<JobEntry[]> | undefined;
let queued: Promise<JobEntry[]> | undefined;

const lane = (value: unknown): SessionLane["name"] => {
  return LANES.find((one) => one === value) || "done";
};

export const jobStateOf = (key: string): Record<string, unknown> | undefined => {
  return readJsonRecord(join(jobsHome(), key, "state.json"));
};

/** What a job was started with, such as its `--model`, which every respawn starts it with again. */
export const startFlagOf = (job: string, name: string): string | undefined => {
  const flags = Flags.parse(jobStateOf(job)?.respawnFlags);
  const at = flags.indexOf(name);
  return at < 0 ? undefined : flags[at + 1];
};

// A stopped job's line is just the word "stopped", which says nothing the lane does not.
const detailOf = (record: Record<string, unknown> | undefined): string | undefined => {
  const line = Json.text(record?.detail);
  return line === record?.state ? undefined : line;
};

// A job's `sessionId` stays its first for good, and a clear moves only `resumeSessionId`, so with no process to ask this is where it is now.
const currentSession = (state: Record<string, unknown> | undefined, first: string): string =>
  Json.text(state?.resumeSessionId) ?? first;

// A job that resumed another job's conversation shares its key, and only the one with a process can be stopped.
const oneByKey = (rows: JobEntry[]): JobEntry[] => {
  const byKey = new Map<string, JobEntry>();
  for (const row of rows) if (!byKey.get(row.key)?.pid) byKey.set(row.key, row);
  return [...byKey.values()];
};

// The status comes off the state file, and a job with none under this root is another Sidecar's to stop.
const fromCli = async (): Promise<JobEntry[] | undefined> => {
  const ran = await Host.run(["agents", "--json", "--all"], { timeoutMs: CLI_TIMEOUT_MS }).catch(() => undefined);
  const parsed = Json.of(ran?.stdout);
  if (!Array.isArray(parsed)) return undefined;
  const out: JobEntry[] = [];
  for (const row of parsed) {
    const record = Json.record(row);
    if (!record) continue;
    const listed = Json.text(record.sessionId);
    const job = Json.text(record.id);
    if (!listed || !job || !isKey(job)) continue;
    const state = jobStateOf(job);
    if (!state) continue;
    const pid = Json.number(record.pid);
    const id = pid ? listed : currentSession(state, listed);
    if (!isSessionId(id)) continue;
    out.push({
      key: keyOf(id),
      job,
      id,
      cwd: Json.text(record.cwd),
      name: Json.text(record.name),
      detail: detailOf(state),
      lane: { name: lane(record.state) },
      pid,
      status: statusOf(record.status),
      needs: Json.text(state?.needs),
      startedAt: Json.number(record.startedAt),
      background: record.kind === "background",
    });
  }
  return oneByKey(out);
};

const liveBySession = (): Map<string, Record<string, unknown>> => {
  const out = new Map<string, Record<string, unknown>>();
  for (const name of listDir(registryHome())) {
    if (!name.endsWith(".json")) continue;
    const record = readJsonRecord(join(registryHome(), name));
    const id = Json.text(record?.sessionId);
    if (record && id) out.set(id, record);
  }
  return out;
};

const entryOnDisk = (name: string, live: Map<string, Record<string, unknown>>): JobEntry | undefined => {
  if (!isKey(name)) return undefined;
  const record = jobStateOf(name);
  if (!record) return undefined;
  const first = Json.text(record.sessionId);
  if (!first || !isSessionId(first) || keyOf(first) !== name) return undefined;
  const id = currentSession(record, first);
  if (!isSessionId(id)) return undefined;
  const held = live.get(id);
  const pid = Json.number(held?.pid);
  return {
    key: keyOf(id),
    job: name,
    id,
    cwd: Json.text(record.cwd),
    name: Json.text(record.name),
    detail: detailOf(record),
    lane: { name: lane(record.state) },
    pid: pid && Processes.isAlive(pid) ? pid : undefined,
    status: pid && Processes.isAlive(pid) ? statusOf(held?.status) : undefined,
    needs: Json.text(record.needs),
    startedAt: Json.number(held?.startedAt),
  };
};

const fromDisk = (): JobEntry[] => {
  const names = listDir(jobsHome());
  const live = liveBySession();
  return oneByKey(names.flatMap((name) => entryOnDisk(name, live) ?? []));
};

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

const loadJobs = async (root: string): Promise<JobEntry[]> => {
  const found = await fromCli();
  const list = found ?? fromDisk();
  cache = { at: Date.now(), root, jobs: list, ...(found ? { view: new Set(found.map((one) => one.key)) } : {}) };
  listed.emit("read");
  return list;
};

const readJobs = (): Promise<JobEntry[]> => {
  reading = loadJobs(configRoot()).finally(() => (reading = undefined));
  return reading;
};

const readAfter = async (current: Promise<JobEntry[]>): Promise<JobEntry[]> => {
  await current;
  queued = undefined;
  return readJobs();
};

// A read in flight can predate what the caller just did, such as a stop, so a caller waits for the next read.
export const refreshJobs = async (): Promise<JobEntry[]> => {
  if (!reading) return heldBack(await readJobs());
  queued ??= readAfter(reading);
  return heldBack(await queued);
};

export const agentView = (): Set<string> | undefined => {
  return cache?.view;
};

// The CLI is a node process per run, so a list gets the last read at once and a stale one refreshes behind it.
export const jobs = (): JobEntry[] => {
  const root = configRoot();
  if (cache?.root !== root) cache = { at: 0, root, jobs: fromDisk() };
  if (!reading && Date.now() - cache.at >= CACHE_MS) void readJobs();
  return heldBack(cache.jobs);
};

/** Reads the list again for a change in the jobs' folder, once the last read is old enough to serve no other. */
export const stirJobs = (): void => {
  due ??= setTimeout(
    () => {
      due = undefined;
      void refreshJobs();
    },
    Math.max(0, (cache?.at ?? 0) + CACHE_MS - Date.now()),
  );
};

export const onJobsRead = (heard: () => void): (() => void) => {
  listed.on("read", heard);
  return () => listed.off("read", heard);
};

export const heldJobOf = (key: string): JobEntry | undefined => jobs().find((one) => one.key === key);

export const freshJobOf = async (key: string): Promise<JobEntry | undefined> =>
  (await refreshJobs()).find((one) => one.key === key);

export const jobOf = (key: string): string => heldJobOf(key)?.job ?? key;

export const keyOfJob = (job: string): string => jobs().find((one) => one.job === job)?.key ?? job;

export const jobStateOfKey = (key: string): Record<string, unknown> | undefined => jobStateOf(jobOf(key));

/** Whether it runs as a background job, asleep or not, which a conversation in the user's terminal never does. */
export const hasJob = (key: string): boolean => Moves.before(Moves.latest(key)).some((one) => !!jobStateOf(one));
