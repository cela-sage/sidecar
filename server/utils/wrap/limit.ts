import { maxBy, sortBy } from "es-toolkit";
import { filled } from "../../../shared/utils/filled.ts";
import { isLimitKind, LIMIT_MS, LIMIT_TIGHT, type LimitKind } from "../../../shared/utils/plan.ts";
import { Plan } from "../usage/plan.ts";

export interface TightLimit {
  kind: LimitKind;
  percent: number;
  back?: number;
}

// Claude Code stops an agent a little before the last percent is told.
const OUT = 99;

const all = (): TightLimit[] => {
  const tight = Plan.held().limits.flatMap(({ kind, percentUsed: percent, resetsAt }): TightLimit[] => {
    const back = Date.parse(resetsAt ?? "") || undefined;
    if (!isLimitKind(kind) || percent < LIMIT_TIGHT || (back && back <= Date.now())) return [];
    return [{ kind, percent, ...filled({ back }) }];
  });
  return sortBy(tight, [({ percent }) => -percent]);
};

const fullest = (): TightLimit | undefined => all()[0];

const out = (): TightLimit | undefined =>
  maxBy(
    all().filter(({ percent }) => percent >= OUT),
    ({ back = Infinity }) => back,
  );

const isBackSince = (at: number): boolean =>
  !out() &&
  Plan.held().limits.some(({ kind, resetsAt }) => {
    const ends = Date.parse(resetsAt ?? "");
    return isLimitKind(kind) && (ends > Date.now() ? ends - LIMIT_MS[kind] : ends) > at;
  });

const next = (): number | undefined => (out() ?? fullest())?.back;

const soonest = (): number | undefined => {
  const ends = Plan.held().limits.flatMap(({ kind, resetsAt }) =>
    isLimitKind(kind) ? [Date.parse(resetsAt ?? "")] : [],
  );
  return ends.filter((end) => end > Date.now()).toSorted((one, other) => one - other)[0];
};

export const TightLimits = { all, fullest, isBackSince, next, out, soonest };
