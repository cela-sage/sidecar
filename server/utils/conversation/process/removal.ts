import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { Pace } from "../../../../lib/pace.ts";
import { Sidecar, configRoot } from "../../../../lib/sidecar/paths.ts";
import { errorText, failureText } from "../../../../lib/text.ts";
import { artifactListsHome, canvasHome, conversationsHome, isKey, jobsHome, keyOf, teamsHome } from "../list/paths.ts";
import { Faces } from "../list/avatar.ts";
import { Links } from "../../link/scan.ts";
import { AgentLog } from "../../log/index.ts";
import { People } from "../../person/people.ts";
import { Reactions } from "../turn/reactions.ts";
import { liveEntries } from "../list/registry.ts";
import { freshJobOf, jobStateOf, refreshJobs, type JobEntry } from "../list/jobs.ts";
import { Host } from "../../../../lib/claude.ts";
import { WorktreeBook } from "../../worktree/book.ts";
import { Processes } from "../../../../lib/processes.ts";
import { Mode } from "../../../../lib/mode.ts";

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

/* A settled pid can be recycled onto an unrelated program, and the recorded start time is in a
   different timezone than `ps` reports, so ownership is proven from the command line instead. */
const ours = async (pid: number): Promise<boolean> => (await Processes.commandOf(pid)).toLowerCase().includes("claude");

// A job's tmp can host a long-running server; removing the directory would kill it mid-flight.
export const holderOf = async (dir: string): Promise<number | undefined> => {
  for (const entry of liveEntries()) {
    if (entry.cwd?.startsWith(`${dir}/`) || entry.cwd === dir) return entry.pid;
  }
  const running = await Processes.list();
  return running.find(({ command, pid }) => command.includes(dir) && pid !== process.pid && Processes.isAlive(pid))
    ?.pid;
};

const kill = async (pid: number): Promise<boolean> => {
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    return !Processes.isAlive(pid);
  }
  await Pace.until(() => !Processes.isAlive(pid), { every: KILL_POLL_MS, within: KILL_DEADLINE_MS });
  return !Processes.isAlive(pid);
};

const claude = async (verb: "stop" | "rm", key: string): Promise<string | undefined> => {
  const ran = await Host.run([verb, key], { timeoutMs: CLI_TIMEOUT_MS }).catch(failureText);
  return typeof ran === "string" ? ran : undefined;
};

const unlisted = async (job: string): Promise<boolean> => {
  return Pace.until(async () => !(await refreshJobs()).some((one) => one.job === job), {
    every: UNLISTED_POLL_MS,
    within: UNLISTED_DEADLINE_MS,
  });
};

const targets = (key: string, job: string): string[] => {
  return [
    join(jobsHome(), job),
    join(artifactListsHome(), `session-${key}`),
    join(canvasHome(), `session-${key}`),
    join(configRoot(), "tasks", `session-${key}`),
    join(teamsHome(), `session-${key}`),
    join(Sidecar.home(), "versions", key),
    join(conversationsHome(), key),
  ];
};

export interface Stopped {
  job?: JobEntry;
  killed?: boolean;
  refused?: string;
}

// A job's folder is named after its first session id, and the daemon revives a signalled background session, so only `claude stop` ends one.
export const stopSession = async (key: string): Promise<Stopped> => {
  if (!isKey(key)) return { refused: "not a session key" };
  AgentLog.stopping(key);

  const job = await freshJobOf(key);
  const dir = job?.job ?? key;
  const state = jobStateOf(dir);
  const id = typeof state?.sessionId === "string" ? state.sessionId : undefined;
  if (state && (!id || keyOf(id) !== dir)) return { refused: "the job's state file does not key to this session" };
  const isolation = state?.bgIsolation;
  if (job?.background) return { job, killed: !(await claude("stop", job.job)) };
  if (isolation && isolation !== "none") {
    return { job, refused: `the job runs in ${String(isolation)} isolation; remove it with \`claude agents\`` };
  }
  if (!job?.pid || !Processes.isAlive(job.pid)) return { job };
  if (!(await ours(job.pid))) return { job, refused: `pid ${job.pid} is not a Claude process; refusing to signal it` };
  const killed = await kill(job.pid);
  return killed ? { job, killed } : { job, killed, refused: `pid ${job.pid} did not stop` };
};

export const removeSession = async (key: string): Promise<Removal> => {
  const { job, ...stopped } = await stopSession(key);
  if (stopped.refused) return { key, removed: [], ...stopped };
  const { killed } = stopped;
  const own = job?.job ?? key;
  const dir = join(jobsHome(), own);
  const held = existsSync(dir) ? await holderOf(dir) : undefined;
  if (held) return { key, removed: [], killed, refused: `pid ${held} is running inside the job directory` };

  WorktreeBook.leave(key);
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
  Links.forget(key);
  Faces.free(key);
  People.archive(key);
  Reactions.forget(key);
  await Mode.forget(key).catch((error: unknown) =>
    console.warn(`sidecar: mode forget ${key} failed: ${errorText(error)}`),
  );
  return { key, removed, killed };
};
