import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { until } from "../../../lib/polling.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { StoppedAll } from "../../../shared/types/session.ts";
import { TurnBus } from "./busy.ts";
import { refreshJobs } from "./jobs.ts";
import { Presences } from "./presence.ts";
import { Host } from "../../../lib/host/index.ts";
import { failureText } from "../../../lib/text.ts";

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
  await until(
    async () => {
      await refreshJobs();
      return !keys.some(isUp);
    },
    { every: POLL_MS, within: goneMs },
  );
  return keys.filter(isUp);
};

const stop = async ({ goneMs = 5000 }: StopOptions = {}): Promise<StoppedAll> => {
  const keys = await online();
  if (!keys.length) return { stopped: [], still: [] };
  const ran = await run(Host.binary(), ["daemon", "stop", "--any"], {
    encoding: "utf8",
    env: Host.env(),
    timeout: COMMAND_MS,
  }).catch(failureText);
  const failed = typeof ran === "string" ? ran : undefined;
  const still = await stillUp(keys, goneMs);
  const stopped = keys.filter((key) => !still.includes(key));
  for (const key of stopped) TurnBus.republish(key);
  if (failed && !stopped.length) throw new Refusal(failed);
  if (failed) console.error(`sidecar: claude daemon stop failed after stopping ${stopped.length}: ${failed}`);
  return { stopped, still };
};

export const StopAll = { online, stop };
