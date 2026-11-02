import { execFile } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { TurnBus } from "./busy.ts";
import { liveSessions } from "./index.ts";
import { claudeBinary, jobs, sessionEnv } from "./jobs.ts";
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

export const hasConversation = (key: string): boolean => {
  const ref = transcriptIndex().get(key);
  return !!ref && hasTurn(ref);
};

// A job holds its first session id for good, so `--resume` on a job's own conversation forks a new key, and only `respawn` keeps it.
const resume = async (key: string): Promise<boolean> => {
  if (isReady(key)) return true;
  const session = liveSessions({ scope: "live", key }).find((one) => one.key === key);
  if (!session) return false;
  if (session.presence === "offline") {
    if (!hasConversation(key)) return false;
    const job = jobs().find((one) => one.key === key)?.job;
    await run(claudeBinary(), job ? ["respawn", job] : ["--bg", "--resume", session.id], {
      cwd: session.cwd,
      env: sessionEnv(),
      timeout: START_MS,
    });
  }
  for (const until = Date.now() + READY_MS; !isReady(key) && Date.now() < until; ) await sleep(POLL_MS);
  const isUp = isReady(key);
  if (isUp) TurnBus.republish(key);
  return isUp;
};

// Resuming a running session forks it, so wakes share one resume and a moved key wakes where it went.
export const wake = (given: string): Promise<boolean> => {
  const key = Moves.latest(given);
  const running = waking.get(key) ?? resume(key).finally(() => waking.delete(key));
  waking.set(key, running);
  return running;
};
