import type { RateLimit } from "../../../shared/types/usage.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { isLimitKind, LIMIT_MS } from "../../../shared/utils/plan.ts";
import { LimitMarks } from "./marks.ts";

const SAME_END_MS = 30 * 60_000;
const ROUNDING_PERCENT = 1;

const endOf = ({ resetsAt = "" }: RateLimit): number => Date.parse(resetsAt);

const isLive = (limit: RateLimit): boolean => endOf(limit) > Date.now();

// A figure of a window that has ended says nothing of the one that runs now.
const isOver = (limit: RateLimit): boolean => endOf(limit) <= Date.now();

// Two readings of one limit can name its end a few seconds apart.
const isSame = (was: RateLimit, now: RateLimit): boolean => Math.abs(endOf(was) - endOf(now)) < SAME_END_MS;

// A model has a week of its own.
const lengthOf = ({ kind, model }: RateLimit): number => {
  if (isLimitKind(kind)) return LIMIT_MS[kind];
  return model ? LIMIT_MS.seven_day : 0;
};

const grown = (now: RateLimit, was: Partial<RateLimit> = {}): RateLimit => {
  const limit = { ...now, ...filled({ resetsAt: was.resetsAt ?? now.resetsAt }) };
  const windowMs = lengthOf(now);
  if (!windowMs || !isLive(limit)) return limit;
  return {
    ...limit,
    marks: LimitMarks.add(was.marks ?? [], { at: Date.now(), percentUsed: now.percentUsed, windowMs }),
  };
};

// An agent tells whole percents of when its reply began, so only a higher one counts.
// Another window while this one runs can be another login's.
const heard = (now: RateLimit, was?: RateLimit): RateLimit => {
  if (!was) return grown(now);
  if (isOver(now)) return was;
  if (!isSame(was, now)) return isLive(was) ? was : grown(now);
  return now.percentUsed < was.percentUsed ? was : grown(now, was);
};

export interface LimitRead {
  was?: RateLimit;
  askedAt: number;
}

// The account's own figure is precise and corrects a rounded one, unless an agent told of more while it was on its way.
const read = (now: RateLimit, { askedAt, was }: LimitRead): RateLimit => {
  if (!was) return grown(now);
  if (isOver(now)) return was;
  if (!isSame(was, now)) return grown(now);
  const { percentUsed } = now;
  const { marks = [] } = was;
  const isAbove = (mark?: { percentUsed: number }): boolean =>
    !!mark && mark.percentUsed - percentUsed > ROUNDING_PERCENT;
  if (isAbove(marks.findLast(({ at }) => at <= askedAt))) return grown(now);
  if (isAbove(marks.at(-1))) return was;
  return grown(now, { ...was, marks: LimitMarks.lower(marks, { percentUsed, windowMs: lengthOf(now) }) });
};

export const LimitWindow = { heard, read };
