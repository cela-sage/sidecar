import type { Presence } from "../../../shared/types/session.ts";
import { jobs, type JobEntry } from "./jobs.ts";
import { entryOf, isAlive, type RegistryEntry } from "./registry.ts";

interface Holding {
  entry?: RegistryEntry;
  job?: JobEntry;
}

// A job's pid covers the moment a session has started and its registry file is not written yet, and the job list can be older than the process.
const of = ({ entry, job }: Holding): Presence => (entry || (job?.pid && isAlive(job.pid)) ? "online" : "offline");

const ofKey = (key: string): Presence => of({ entry: entryOf(key), job: jobs().find((one) => one.key === key) });

export const Presences = { of, ofKey };
