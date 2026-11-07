import { execFile } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { StoppedAll } from "../../../shared/types/session.ts";
import { TurnBus } from "./busy.ts";
import { refreshJobs } from "./jobs.ts";
import { Presences } from "./presence.ts";
import { Host } from "../../../lib/host/index.ts";

export interface StopOptions {
  goneMs?: number;
}

const COMMAND_MS = 30_000;
const POLL_MS = 250;

const run = promisify(execFile);

// The command ends background conversations alone, so a terminal session is neither counted nor stopped.
const online = async (): Promise<string[]> =>
  (await refreshJobs()).filter((one) => one.background && one.pid).map((one) => one.key);

const isUp = (key: string): boolean => Presences.ofKey(key) === "online";

const stillUp = async (keys: string[], goneMs: number): Promise<string[]> => {
  for (const until = Date.now() + goneMs; Date.now() < until; await sleep(POLL_MS)) {
    await refreshJobs();
    if (!keys.some(isUp)) return [];
  }
  return keys.filter(isUp);
};

const stop = async ({ goneMs = 5000 }: StopOptions = {}): Promise<StoppedAll> => {
  const keys = await online();
  if (!keys.length) return { stopped: [], still: [] };
  const failed = await run(Host.binary(), ["daemon", "stop", "--any"], {
    encoding: "utf8",
    env: Host.env(),
    timeout: COMMAND_MS,
  }).then(
    () => undefined,
    (error: Error & { stderr?: string }) => (error.stderr || error.message).trim(),
  );
  const still = await stillUp(keys, goneMs);
  const stopped = keys.filter((key) => !still.includes(key));
  for (const key of stopped) TurnBus.republish(key);
  if (failed && !stopped.length) throw new Refusal(failed);
  if (failed) console.error(`sidecar: claude daemon stop failed after stopping ${stopped.length}: ${failed}`);
  return { stopped, still };
};

export const StopAll = { online, stop };
