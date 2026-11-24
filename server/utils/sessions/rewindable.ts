import { jobStateOf, type JobEntry } from "./jobs.ts";

const is = (job?: JobEntry): boolean => {
  if (!job?.background) return false;
  const isolation = jobStateOf(job.job)?.bgIsolation;
  return !isolation || isolation === "none";
};

export const Rewindable = { is };
