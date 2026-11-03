import { execFile } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import z from "zod";
import { TurnBus } from "./busy.ts";
import { SessionCommands } from "./commands.ts";
import { liveSessions } from "./index.ts";
import { claudeBinary, jobs, jobStateOf, refreshJobs, sessionEnv } from "./jobs.ts";
import { Moves } from "./moves.ts";
import { entryOf, keyFileOf } from "./registry.ts";
import { hasTurn, transcriptIndex } from "./transcripts.ts";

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

// The inbox opens before the mod's hooks load, and a message in that gap reaches Claude framed as another session's.
const modHeard = async (key: string, since: number): Promise<void> => {
  const within = z.coerce.number().nonnegative().catch(5000).parse(process.env.SIDECAR_MOD_MS);
  for (const until = Date.now() + within; SessionCommands.answeredAt(key) < since && Date.now() < until; )
    await sleep(POLL_MS);
};

// A job holds its first session id for good, so `--resume` on a job's own conversation forks a new key, and only `respawn` keeps it.
const resume = async (key: string): Promise<boolean> => {
  if (isReady(key)) return true;
  await refreshJobs();
  const session = liveSessions({ scope: "live", key }).find((one) => one.key === key);
  if (!session) return false;
  const isAsleep = session.presence === "offline";
  const since = Date.now();
  if (isAsleep) {
    if (!canWake(key)) return false;
    const job = jobHolding(key);
    await run(claudeBinary(), job ? ["respawn", job] : ["--bg", "--resume", session.id], {
      cwd: session.cwd,
      env: sessionEnv(),
      timeout: START_MS,
    });
  }
  for (const until = Date.now() + READY_MS; !isReady(key) && Date.now() < until; ) await sleep(POLL_MS);
  const isUp = isReady(key);
  if (isUp && isAsleep) await modHeard(key, since);
  if (isUp) TurnBus.republish(key);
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
