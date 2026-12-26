import type { Download } from "~~/shared/types/download";

const isIn = ({ loaded, total }: Download): boolean => !!total && loaded >= total;

const doneOf = (download?: Download): number => (download?.total ? Math.min(download.loaded / download.total, 1) : 0);

const amountOf = ({ leftMs, loaded, total }: Download): string =>
  [Count.loaded(loaded, total), leftMs && `${When.elapsed(leftMs)} left`].filter(Boolean).join(", ");

const stateOf = (download?: Download): string => {
  if (!download) return "is downloading";
  return isIn(download) ? "is being installed" : `is downloading from ${download.from}`;
};

export const Downloads = { amountOf, doneOf, isIn, stateOf };
