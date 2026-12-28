import type { LimitMark, RateLimit } from "../../../shared/types/usage.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { isLimitKind } from "../../../shared/utils/plan.ts";
import { LimitWindow } from "./window.ts";

const APART_PERCENT = 1;

const grown = (marks: LimitMark[], { percentUsed }: RateLimit): LimitMark[] => {
  const last = marks.at(-1);
  if (last && percentUsed - last.percentUsed < APART_PERCENT) return marks;
  return [...marks, { at: Date.now(), percentUsed }];
};

const add = (limits: RateLimit[], before: RateLimit[]): RateLimit[] =>
  limits.map((limit) => {
    if (!isLimitKind(limit.kind) || !limit.resetsAt) return limit;
    const was = before.find(({ kind }) => kind === limit.kind);
    const isGrowing = was && LimitWindow.isSame(was, limit) && !LimitWindow.isBehind(was, limit);
    const marks = isGrowing ? (was.marks ?? []) : [];
    return { ...limit, ...filled({ marks: grown(marks, limit) }) };
  });

export const LimitMarks = { add };
