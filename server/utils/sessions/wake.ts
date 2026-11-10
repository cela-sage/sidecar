import { execFile } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import type { LiveSession } from "../../../shared/types/session.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { TurnBus } from "./busy.ts";
import { liveSessions } from "./index.ts";
import { jobs, jobStateOf, refreshJobs } from "./jobs.ts";
import { Moves } from "./moves.ts";
import { entryOf, keyFileOf } from "./registry.ts";
import { Roles } from "./roles.ts";
import { hasTurn, transcriptIndex } from "./transcripts.ts";
import { Host } from "../../../lib/host/index.ts";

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

const resumeArgs = ({ id, name }: LiveSession): string[] => {
  const seat = name ? Titles.parse(name)?.role : undefined;
  return [
    "--bg",
    "--resume",
    id,
    ...(name ? ["-n", name] : []),
    ...(seat && Roles.fileOf(seat) ? ["--agent", Roles.agentOf(seat)] : []),
  ];
};

// A job holds its first session id for good, so `--resume` on a job's own conversation forks a new key, and only `respawn` keeps it.
const resume = async (key: string): Promise<boolean> => {
  if (isReady(key)) return true;
  await refreshJobs();
  const session = liveSessions({ scope: "live", key }).find((one) => one.key === key);
  if (!session) return false;
  const isAsleep = session.presence === "offline";
  if (isAsleep) {
    if (!canWake(key)) return false;
    const job = jobHolding(key);
    await run(Host.binary(), job ? ["respawn", job] : resumeArgs(session), {
      cwd: session.cwd,
      env: Host.env(),
      timeout: START_MS,
    });
  }
  for (const until = Date.now() + READY_MS; !isReady(key) && Date.now() < until;) await sleep(POLL_MS);
  const isUp = isReady(key);
  if (isUp) TurnBus.republish(key);
  // The read above saw it stopped, and that holds its lane on done until the next read.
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
