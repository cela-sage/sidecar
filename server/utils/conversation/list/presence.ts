import { Pace } from "../../../../lib/pace.ts";
import type { Presence } from "../../../../shared/types/conversation/status.ts";
import { jobs, refreshJobs, type JobEntry } from "./jobs.ts";
import { Moves } from "./move.ts";
import { keyOf } from "./paths.ts";
import { entryOf, liveEntries, newestFirst, type RegistryEntry } from "./registry.ts";
import { Processes } from "../../../../lib/processes.ts";

const POLL_MS = 100;

interface Holding {
  entry?: RegistryEntry;
  job?: JobEntry;
}

// A job's pid covers the moment a session has started and its registry file is not written yet, and the job list can be older than the process.
const of = ({ entry, job }: Holding): Presence =>
  entry || (job?.pid && Processes.isAlive(job.pid)) ? "online" : "offline";

const snapshot = (): ((key: string) => Presence) => {
  const oldestFirst = newestFirst(liveEntries()).toReversed();
  const entries = new Map(oldestFirst.map((entry) => [keyOf(entry.id), entry]));
  const byKey = new Map(
    jobs()
      .toReversed()
      .map((job) => [job.key, job]),
  );
  const latest = Moves.follow();
  return (key) => of({ entry: entries.get(key) ?? entries.get(latest(key)), job: byKey.get(key) });
};

const ofKey = (key: string): Presence => snapshot()(key);

const isGone = (key: string, within: number): Promise<boolean> =>
  Pace.until(
    async () => {
      if (!entryOf(key)) await refreshJobs();
      return ofKey(key) === "offline";
    },
    { every: POLL_MS, within },
  );

export const Presences = { isGone, of, ofKey, snapshot };
