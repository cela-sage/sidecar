import { partition } from "es-toolkit";
import { Pace } from "../../../../lib/pace.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { StoppedAll } from "../../../../shared/types/conversation/status.ts";
import { TurnBus } from "../turn/bus.ts";
import { refreshJobs } from "../list/jobs.ts";
import { Presences } from "../list/presence.ts";
import { Host } from "../../../../lib/claude.ts";
import { failureText } from "../../../../lib/text.ts";
import { AgentLog } from "../../log/index.ts";

export interface StopOptions {
  goneMs?: number;
}

const COMMAND_MS = 30_000;
const POLL_MS = 100;

// The command ends background conversations alone, so a terminal session is neither counted nor stopped.
const online = async (): Promise<string[]> =>
  (await refreshJobs()).filter((one) => one.background && one.pid).map((one) => one.key);

// They end one after another, up to a second after the command, so whoever is gone is told at once.
const stillUp = async (keys: string[], goneMs: number): Promise<string[]> => {
  let up = keys;
  await Pace.until(
    () => {
      const presenceOf = Presences.snapshot();
      const [there, gone] = partition(up, (key) => presenceOf(key) === "online");
      up = there;
      for (const key of gone) TurnBus.republish(key);
      return !up.length;
    },
    { every: POLL_MS, within: goneMs },
  );
  await refreshJobs();
  return up;
};

const stop = async ({ goneMs = 5000 }: StopOptions = {}): Promise<StoppedAll> => {
  const keys = await online();
  if (!keys.length) return { stopped: [], still: [] };
  for (const key of keys) AgentLog.stopping(key);
  const ran = await Host.run(["daemon", "stop", "--any"], { timeoutMs: COMMAND_MS }).catch(failureText);
  const failed = typeof ran === "string" ? ran : undefined;
  const still = await stillUp(keys, goneMs);
  const stopped = keys.filter((key) => !still.includes(key));
  if (failed && !stopped.length) throw new Refusal(failed);
  if (failed) console.error(`sidecar: claude daemon stop failed after stopping ${stopped.length}: ${failed}`);
  return { stopped, still };
};

export const StopAll = { online, stop };
