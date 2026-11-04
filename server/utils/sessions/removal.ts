import { execFile, execFileSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { readTextSafe } from "../../../lib/files.ts";
import { Sidecar, configRoot } from "../../../lib/sidecar/paths.ts";
import { artifactListsHome, canvasHome, conversationsHome, isKey, jobsHome, keyOf, teamsHome } from "./paths.ts";
import { Folds } from "./folds.ts";
import { Links } from "./links.ts";
import { isAlive, liveEntries } from "./registry.ts";
import { claudeBinary, jobStateOf, refreshJobs, type JobEntry } from "./jobs.ts";

export interface Removal {
  key: string;
  removed: string[];
  killed?: boolean;
  refused?: string;
}

const KILL_DEADLINE_MS = 3000;
const KILL_POLL_MS = 100;
const CLI_TIMEOUT_MS = 15_000;
const UNLISTED_DEADLINE_MS = 5000;
const UNLISTED_POLL_MS = 250;

const run = promisify(execFile);

function commandOf(pid: number): string {
  try {
    return execFileSync("ps", ["-o", "command=", "-p", String(pid)], { encoding: "utf8", timeout: 2000 }).trim();
  } catch {
    return "";
  }
}

/* A settled pid can be recycled onto an unrelated program, and the recorded start time is in a
   different timezone than `ps` reports, so ownership is proven from the command line instead. */
function ours(pid: number): boolean {
  return commandOf(pid).toLowerCase().includes("claude");
}

// A job's tmp can host a long-running server; removing the directory would kill it mid-flight.
function holder(dir: string): number | undefined {
  for (const entry of liveEntries()) {
    if (entry.cwd?.startsWith(`${dir}/`) || entry.cwd === dir) return entry.pid;
  }
  let listing: string;
  try {
    listing = execFileSync("ps", ["-Ao", "pid=,command="], { encoding: "utf8", timeout: 5000 });
  } catch {
    return undefined;
  }
  for (const line of listing.split("\n")) {
    if (!line.includes(dir)) continue;
    const pid = Number.parseInt(line.trim().split(/\s+/)[0] || "", 10);
    if (pid && pid !== process.pid && isAlive(pid)) return pid;
  }
  return undefined;
}

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

async function kill(pid: number): Promise<boolean> {
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    return !isAlive(pid);
  }
  const until = Date.now() + KILL_DEADLINE_MS;
  while (Date.now() < until) {
    if (!isAlive(pid)) return true;
    await wait(KILL_POLL_MS);
  }
  return !isAlive(pid);
}

const claude = (verb: "stop" | "rm", key: string): Promise<string | undefined> =>
  run(claudeBinary(), [verb, key], { encoding: "utf8", timeout: CLI_TIMEOUT_MS }).then(
    () => undefined,
    (error: Error & { stderr?: string }) => (error.stderr || error.message).trim(),
  );

async function unlisted(job: string): Promise<boolean> {
  const until = Date.now() + UNLISTED_DEADLINE_MS;
  while (Date.now() < until) {
    if (!(await refreshJobs()).some((one) => one.job === job)) return true;
    await wait(UNLISTED_POLL_MS);
  }
  return false;
}

function targets(key: string, job: string): string[] {
  return [
    join(jobsHome(), job),
    join(artifactListsHome(), `session-${key}`),
    join(canvasHome(), `session-${key}`),
    join(configRoot(), "tasks", `session-${key}`),
    join(teamsHome(), `session-${key}`),
    join(Sidecar.home(), "versions", key),
    join(conversationsHome(), key),
    Links.ledger(key),
  ];
}

const forgetMode = (key: string): void => {
  const root = readTextSafe(join(configRoot(), "mode", "plugin-root"))?.trim();
  if (!root) return;
  try {
    execFileSync(join(root, "bin", "mode"), ["--session", key, "forget"], { stdio: "ignore", timeout: 5000 });
  } catch (error) {
    console.warn(`sidecar: mode forget ${key} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
};

export interface Stopped {
  job?: JobEntry;
  killed?: boolean;
  refused?: string;
}

export async function stopSession(key: string): Promise<Stopped> {
  if (!isKey(key)) return { refused: "not a session key" };

  const job = (await refreshJobs()).find((one) => one.key === key);
  const dir = job?.job ?? key;
  const state = jobStateOf(dir);
  const id = typeof state?.sessionId === "string" ? state.sessionId : undefined;
  // The directory is named after the job's first session id, so a mismatch means it is somebody else's.
  if (state && (!id || keyOf(id) !== dir)) return { refused: "the job's state file does not key to this session" };
  const isolation = state?.bgIsolation;
  // The daemon resumes a background session it owns after a signal, so only its own stop and rm end one.
  if (job?.background) return { job, killed: !(await claude("stop", job.job)) };
  if (isolation && isolation !== "none") {
    return { job, refused: `the job runs in ${String(isolation)} isolation; remove it with \`claude agents\`` };
  }
  if (!job?.pid || !isAlive(job.pid)) return { job };
  if (!ours(job.pid)) return { job, refused: `pid ${job.pid} is not a Claude process; refusing to signal it` };
  const killed = await kill(job.pid);
  return killed ? { job, killed } : { job, killed, refused: `pid ${job.pid} did not stop` };
}

export async function removeSession(key: string): Promise<Removal> {
  const { job, ...stopped } = await stopSession(key);
  if (stopped.refused) return { key, removed: [], ...stopped };
  const { killed } = stopped;
  const own = job?.job ?? key;
  const dir = join(jobsHome(), own);
  const held = existsSync(dir) ? holder(dir) : undefined;
  if (held) return { key, removed: [], killed, refused: `pid ${held} is running inside the job directory` };

  if (job?.background) {
    const failed = await claude("rm", own);
    if (failed) return { key, removed: [], killed, refused: `claude rm ${own} failed: ${failed}` };
    if (!(await unlisted(own))) return { key, removed: [], killed, refused: "claude agents still lists it" };
  }

  const root = configRoot();
  const removed: string[] = [];
  for (const target of targets(key, own)) {
    if (!target.startsWith(`${root}/`) || !existsSync(target)) continue;
    try {
      rmSync(target, { recursive: true, force: true });
      removed.push(target);
    } catch {
      return { key, removed, killed, refused: `could not remove ${target}` };
    }
  }
  Folds.forget(key);
  forgetMode(key);
  return { key, removed, killed };
}
