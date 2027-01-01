import type { RateLimit } from "../../../shared/types/usage.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { isLimitKind } from "../../../shared/utils/plan.ts";
import { LimitMarks } from "./marks.ts";

const SAME_END_MS = 30 * 60_000;
const ROUNDING_PERCENT = 1;

const endOf = ({ resetsAt = "" }: RateLimit): number => Date.parse(resetsAt);

const isLive = (limit: RateLimit): boolean => endOf(limit) > Date.now();

// Two readings of one limit can name its end a few seconds apart.
const isSame = (was: RateLimit, now: RateLimit): boolean => Math.abs(endOf(was) - endOf(now)) < SAME_END_MS;

const isPast = (was: RateLimit, now: RateLimit): boolean => !isLive(now) && (isLive(was) || endOf(now) <= endOf(was));

const grown = (now: RateLimit, was: Partial<RateLimit> = {}): RateLimit => {
  const { kind, percentUsed } = now;
  const resetsAt = was.resetsAt ?? now.resetsAt;
  if (!isLimitKind(kind) || !resetsAt) return { ...now, ...filled({ resetsAt }) };
  const marks = LimitMarks.add(was.marks ?? [], { at: Date.now(), kind, percentUsed });
  return { ...now, resetsAt, marks };
};

// An agent tells whole percents, of when its reply began, so its figure counts only where it is the higher one.
const heard = (now: RateLimit, was?: RateLimit): RateLimit => {
  if (!was) return grown(now);
  if (isPast(was, now)) return was;
  if (!isSame(was, now)) return grown(now);
  return now.percentUsed < was.percentUsed ? was : grown(now, was);
};

export interface LimitRead {
  was?: RateLimit;
  askedAt: number;
}

// The account's own figure is precise and corrects a rounded one, unless an agent told of more while it was on its way.
const read = (now: RateLimit, { askedAt, was }: LimitRead): RateLimit => {
  if (!was) return grown(now);
  if (now.resetsAt && isPast(was, now)) return was;
  if (!isSame(was, now)) return grown(now);
  const { kind, percentUsed } = now;
  const { marks = [] } = was;
  const isAbove = (mark?: { percentUsed: number }): boolean =>
    !!mark && mark.percentUsed - percentUsed > ROUNDING_PERCENT;
  if (isAbove(marks.findLast(({ at }) => at <= askedAt))) return grown(now);
  if (isAbove(marks.at(-1))) return was;
  return grown(now, { ...was, marks: isLimitKind(kind) ? LimitMarks.lower(marks, { kind, percentUsed }) : [] });
};

export const LimitWindow = { heard, read };
