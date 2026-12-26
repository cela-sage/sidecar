import type { Download } from "~~/shared/types/download";
import { CLAUDE_LINK } from "~~/shared/utils/claude";

/** What the installer is at, in one line. */
const lineOf = (download?: Download): string => {
  if (!download) return "looking for the newest version";
  if (Downloads.isIn(download)) return `checking it, then putting it at ${CLAUDE_LINK}`;
  return Downloads.amountOf(download);
};

export const ClaudeProgress = { lineOf };
