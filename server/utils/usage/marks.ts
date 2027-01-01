import type { LimitMark } from "../../../shared/types/usage.ts";
import { LIMIT_MS, type LimitKind } from "../../../shared/utils/plan.ts";

interface Filled {
  kind: LimitKind;
  percentUsed: number;
}

const APART_PERCENT = 1;
const STEPS = 100;

// Kept neighbours are 1% or a hundredth of the window apart, so a whole window holds 201 at most.
const add = (marks: LimitMark[], { at, kind, percentUsed }: Filled & LimitMark): LimitMark[] => {
  const now = { at, percentUsed: Math.min(percentUsed, 100) };
  const last = marks.at(-1);
  if (!last) return [now];
  const isApart = now.percentUsed - last.percentUsed >= APART_PERCENT || now.at - last.at >= LIMIT_MS[kind] / STEPS;
  if (!isApart) return marks;
  const isFlat = marks.length > 1 && marks.slice(-2).every(({ percentUsed }) => percentUsed === now.percentUsed);
  return [...(isFlat ? marks.slice(0, -1) : marks), now];
};

/** The curve with nothing above a figure that is more precise than the ones it holds. */
const lower = (marks: LimitMark[], { kind, percentUsed }: Filled): LimitMark[] => {
  let lowered = marks.filter((mark) => mark.percentUsed <= percentUsed);
  for (const { at } of marks.slice(lowered.length)) lowered = add(lowered, { at, kind, percentUsed });
  return lowered;
};

export const LimitMarks = { add, lower };
