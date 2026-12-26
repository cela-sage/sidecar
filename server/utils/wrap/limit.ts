import { maxBy, sortBy } from "es-toolkit";
import { filled } from "../../../shared/utils/filled.ts";
import { isLimitKind, LIMIT_MS, LIMIT_TIGHT, type LimitKind } from "../../../shared/utils/plan.ts";
import { Plan } from "../usage/plan.ts";

export interface TightLimit {
  kind: LimitKind;
  percent: number;
  /** When it starts again. */
  back?: number;
}

// Claude Code stops an agent a little before the last percent is told.
const OUT = 99;

/** The plan's limits with little left, the fullest first. */
const all = (): TightLimit[] => {
  const tight = Plan.held().limits.flatMap(({ kind, percentUsed: percent, resetsAt }): TightLimit[] => {
    const back = Date.parse(resetsAt ?? "") || undefined;
    if (!isLimitKind(kind) || percent < LIMIT_TIGHT || (back && back <= Date.now())) return [];
    return [{ kind, percent, ...filled({ back }) }];
  });
  return sortBy(tight, [({ percent }) => -percent]);
};

const fullest = (): TightLimit | undefined => all()[0];

/** The limit that is used up, and the one that takes longest to start again where there are two. */
const out = (): TightLimit | undefined =>
  maxBy(
    all().filter(({ percent }) => percent >= OUT),
    ({ back = Infinity }) => back,
  );

/** Whether a limit started again after a moment and none is used up now, so work that stopped at that moment can go on. */
const isBackSince = (at: number): boolean =>
  !out() &&
  Plan.held().limits.some(({ kind, resetsAt }) => {
    const ends = Date.parse(resetsAt ?? "");
    return isLimitKind(kind) && (ends > Date.now() ? ends - LIMIT_MS[kind] : ends) > at;
  });

/** When there is something to work with again. */
const next = (): number | undefined => (out() ?? fullest())?.back;

/** When the first limit starts again, however much of it is used. */
const soonest = (): number | undefined => {
  const ends = Plan.held().limits.flatMap(({ kind, resetsAt }) =>
    isLimitKind(kind) ? [Date.parse(resetsAt ?? "")] : [],
  );
  return ends.filter((end) => end > Date.now()).toSorted((one, other) => one - other)[0];
};

export const TightLimits = { all, fullest, isBackSince, next, out, soonest };
