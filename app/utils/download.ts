import type { Download } from "~~/shared/types/download";

/** Whether all of it is here. */
const isIn = ({ loaded, total }: Download): boolean => !!total && loaded >= total;

/** How much of it is in, from 0 to 1. */
const doneOf = (download?: Download): number => (download?.total ? Math.min(download.loaded / download.total, 1) : 0);

/** How much is in and how long the rest takes: 84 of 340 MB, 12 s left. */
const amountOf = ({ leftMs, loaded, total }: Download): string =>
  [Count.loaded(loaded, total), leftMs && `${When.elapsed(leftMs)} left`].filter(Boolean).join(", ");

/** What it is at, said after its version. */
const stateOf = (download?: Download): string => {
  if (!download) return "is downloading";
  return isIn(download) ? "is being installed" : `is downloading from ${download.from}`;
};

export const Downloads = { amountOf, doneOf, isIn, stateOf };
