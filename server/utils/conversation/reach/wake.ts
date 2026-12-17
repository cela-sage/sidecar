import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { promisify } from "node:util";
import { until } from "../../../../lib/polling.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { Projects } from "../../project/index.ts";
import { Board } from "../../board/file.ts";
import { TurnBus } from "../turn/bus.ts";
import { Follows } from "../list/follow.ts";
import { liveSessions } from "../list/index.ts";
import { jobSessionIdOf, jobs, jobStateOf, refreshJobs } from "../list/jobs.ts";
import { Moves } from "../list/move.ts";
import { entryOf, keyFileOf } from "../list/registry.ts";
import { Roles } from "../process/role.ts";
import { Seating } from "../../team/seating.ts";
import { hasTurn, transcriptIndex } from "../list/transcripts.ts";
import { Host } from "../../../../lib/claude.ts";

const START_MS = 30_000;
const READY_MS = 15_000;
const POLL_MS = 200;

const run = promisify(execFile);
const waking = new Map<string, Promise<boolean>>();

const isReady = (key: string): boolean => {
  const entry = entryOf(key);
  return !!entry?.messagingSocketPath && !!keyFileOf(entry.pid);
};

const jobHolding = (key: string): string | undefined => jobs().find((one) => one.key === key)?.job;

// `respawn` brings a job back on its key whatever it holds, a job now running another key would fork, and any other key needs a turn.
export const canWake = (key: string): boolean => {
  if (jobHolding(key)) return true;
  if (jobStateOf(key)) return false;
  const ref = transcriptIndex().get(key);
  return !!ref && hasTurn(ref);
};

const resumeArgs = ({ id, name, seat }: LiveSession): string[] => {
  const picked = Roles.agentFor(seat);
  return ["--bg", "--resume", id, ...(name ? ["-n", name] : []), ...(picked?.file ? ["--agent", picked.agent] : [])];
};

const folderOf = ({ key, cwd }: LiveSession): string => {
  if (existsSync(cwd)) return cwd;
  const project = Projects.find(Seating.of(key)?.project);
  if (project?.folder && existsSync(project.folder)) return project.folder;
  throw new Error(`its folder ${cwd} is gone and its seat names no project folder to start in`);
};

// respawn restarts a job in the folder it last ran in and refuses one that is gone, so that job resumes elsewhere, which claude does under a new key.
const start = async (session: LiveSession): Promise<string> => {
  const job = jobHolding(session.key);
  const cwd = folderOf(session);
  const isHome = cwd === session.cwd;
  const args = job && isHome ? ["respawn", job] : resumeArgs(session);
  const ran = await run(Host.binary(), args, { cwd, env: Host.env(), timeout: START_MS });
  const to = isHome ? undefined : Host.printedKey(ran.stdout);
  if (!to || to === session.key) return session.key;
  const id = jobSessionIdOf(to);
  if (id) Board.carry({ from: session.id, to: id });
  Follows.moved({ from: session.key, to, kind: "move" });
  console.info(`[wake] ${session.name ?? session.key} woke in ${cwd} as ${to}, since ${session.cwd} is gone`);
  return to;
};

// A job keeps its first id, so only `respawn` wakes it without a fork, and jobs are read again because the last read still says done.
const resume = async (key: string): Promise<boolean> => {
  if (isReady(key)) return true;
  await refreshJobs();
  const session = liveSessions({ scope: "live", key }).find((one) => one.key === key);
  if (!session) return false;
  const isAsleep = session.presence === "offline";
  if (isAsleep && !canWake(key)) return false;
  const now = isAsleep ? await start(session) : key;
  await until(() => isReady(now), { every: POLL_MS, within: READY_MS });
  const isUp = isReady(now);
  if (isUp) TurnBus.republish(now);
  if (isUp && isAsleep) void refreshJobs();
  return isUp;
};

// Resuming a running session forks it, so wakes share one resume and a moved key wakes where it went.
export const wake = (given: string): Promise<boolean> => {
  const key = Moves.latest(given);
  const running =
    waking.get(key) ??
    resume(key)
      .catch((error: unknown) => {
        console.error(`[wake] could not resume ${key}`, error);
        return false;
      })
      .finally(() => waking.delete(key));
  waking.set(key, running);
  return running;
};
