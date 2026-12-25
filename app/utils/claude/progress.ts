import type { ClaudeDownload } from "~~/shared/types/claude";
import { CLAUDE_LINK } from "~~/shared/utils/claude";

const isIn = ({ loaded, total }: ClaudeDownload): boolean => !!total && loaded >= total;

/** What the installer is at, in one line. */
const lineOf = (download?: ClaudeDownload): string => {
  if (!download) return "looking for the newest version";
  if (isIn(download)) return `checking it, then putting it at ${CLAUDE_LINK}`;
  const { leftMs, loaded, total } = download;
  return [Count.loaded(loaded, total), leftMs && `${When.elapsed(leftMs)} left`].filter(Boolean).join(", ");
};

/** How much of it is in, from 0 to 1. */
const doneOf = (download?: ClaudeDownload): number =>
  download?.total ? Math.min(download.loaded / download.total, 1) : 0;

export const ClaudeProgress = { doneOf, lineOf };
