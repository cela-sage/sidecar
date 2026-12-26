import type { LimitMark, RateLimit } from "../../../shared/types/usage.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { isLimitKind } from "../../../shared/utils/plan.ts";

const APART_PERCENT = 1;
const SAME_RESET_MS = 30 * 60_000;

// Two readings of one limit can name its end a few seconds apart.
const isSame = (was: RateLimit, now: RateLimit): boolean =>
  was.percentUsed <= now.percentUsed &&
  Math.abs(Date.parse(was.resetsAt ?? "") - Date.parse(now.resetsAt ?? "")) < SAME_RESET_MS;

const grown = (marks: LimitMark[], { percentUsed }: RateLimit): LimitMark[] => {
  const last = marks.at(-1);
  if (last && percentUsed - last.percentUsed < APART_PERCENT) return marks;
  return [...marks, { at: Date.now(), percentUsed }];
};

/** Keeps how each limit filled up, and starts over with the limit. */
const add = (limits: RateLimit[], before: RateLimit[]): RateLimit[] =>
  limits.map((limit) => {
    if (!isLimitKind(limit.kind) || !limit.resetsAt) return limit;
    const was = before.find(({ kind }) => kind === limit.kind);
    const marks = was && isSame(was, limit) ? (was.marks ?? []) : [];
    return { ...limit, ...filled({ marks: grown(marks, limit) }) };
  });

export const LimitMarks = { add };
