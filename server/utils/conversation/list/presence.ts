import type { Presence } from "../../../../shared/types/conversation/status.ts";
import { jobs, type JobEntry } from "./jobs.ts";
import { Moves } from "./move.ts";
import { keyOf } from "./paths.ts";
import { isAlive, liveEntries, type RegistryEntry } from "./registry.ts";

interface Holding {
  entry?: RegistryEntry;
  job?: JobEntry;
}

// A job's pid covers the moment a session has started and its registry file is not written yet, and the job list can be older than the process.
const of = ({ entry, job }: Holding): Presence => (entry || (job?.pid && isAlive(job.pid)) ? "online" : "offline");

const snapshot = (): ((key: string) => Presence) => {
  const oldestFirst = liveEntries().toSorted((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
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

export const Presences = { of, ofKey, snapshot };
