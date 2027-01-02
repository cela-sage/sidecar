import { partition } from "es-toolkit";
import { Pace } from "../../../../lib/pace.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { StoppedAll } from "../../../../shared/types/conversation/status.ts";
import { TurnBus } from "../turn/bus.ts";
import { refreshJobs, type JobEntry } from "../list/jobs.ts";
import { Presences } from "../list/presence.ts";
import { Naps } from "../sleep/naps.ts";
import { Host } from "../../../../lib/claude.ts";
import { failureText } from "../../../../lib/text.ts";
import { AgentLog } from "../../log/index.ts";
import { Seating } from "../../team/seating.ts";

export interface StopOptions {
  goneMs?: number;
}

const COMMAND_MS = 30_000;
const POLL_MS = 100;

interface Running {
  agents: JobEntry[];
  others: JobEntry[];
}

const running = async (): Promise<Running> => {
  const seats = Seating.all();
  const [agents, others] = partition(
    (await refreshJobs()).filter((one) => one.background && one.pid),
    ({ key }) => seats.has(key),
  );
  return { agents, others };
};

const online = async (): Promise<string[]> => (await running()).agents.map(({ key }) => key);

// Stopping the daemon ends every background conversation, so beside one of the user's own each agent is stopped by itself.
const end = async ({ agents, others }: Running): Promise<unknown> =>
  others.length
    ? Promise.all(agents.map(({ job }) => Host.run(["stop", job], { timeoutMs: COMMAND_MS })))
    : Host.run(["daemon", "stop", "--any"], { timeoutMs: COMMAND_MS });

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

const stopOnline = async ({ goneMs = 5000 }: StopOptions): Promise<StoppedAll> => {
  const now = await running();
  const keys = now.agents.map(({ key }) => key);
  if (!keys.length) return { stopped: [], still: [] };
  for (const key of keys) AgentLog.stopping(key);
  const ran = await end(now).catch(failureText);
  const failed = typeof ran === "string" ? ran : undefined;
  const still = await stillUp(keys, goneMs);
  const stopped = keys.filter((key) => !still.includes(key));
  if (failed && !stopped.length) throw new Refusal(failed);
  if (failed) console.error(`sidecar: stopping every agent failed after ${stopped.length}: ${failed}`);
  return { stopped, still };
};

const endNaps = (): void => {
  for (const key of Naps.all()) {
    Naps.over(key);
    TurnBus.republish(key);
  }
};

/** Takes every agent offline, whoever sleeps by itself or is about to as well, so that an `@all` wakes none of them. */
const stop = (options: StopOptions = {}): Promise<StoppedAll> => stopOnline(options).finally(endNaps);

export const StopAll = { online, stop };
