import type { ChartPoint } from "@cela/design";
import { clamp } from "es-toolkit";
import type { LimitMark } from "~~/shared/types/usage";

export interface PlanChart {
  points: ChartPoint[];
  ahead?: ChartPoint;
  empty?: number;
}

interface Filling {
  start: number;
  end: number;
  now: number;
  percent: number;
  marks?: LimitMark[];
  out?: number;
}

const AHEAD_FROM = 0.1;

const aheadOf = ({ x, y }: ChartPoint): ChartPoint | undefined => {
  if (!y || y >= 1 || x < AHEAD_FROM) return undefined;
  const pace = y / x;
  return pace > 1 ? { x: 1 / pace, y: 1 } : { x: 1, y: pace };
};

const of = ({ end, marks = [], now, out, percent, start }: Filling): PlanChart => {
  const pointOf = (at: number, used: number): ChartPoint => ({
    x: clamp((at - start) / (end - start), 0, 1),
    y: clamp(used / 100, 0, 1),
  });
  const known = marks.filter(({ at }) => at >= start);
  const full = percent >= 100 ? (known.find(({ percentUsed }) => percentUsed >= 100)?.at ?? now) : undefined;
  const here = pointOf(full ?? now, percent);
  const outAt = full ?? out;
  return {
    points: [{ x: 0, y: 0 }, ...known.map(({ at, percentUsed }) => pointOf(at, percentUsed)), here],
    ...filled({ ahead: aheadOf(here) }),
    ...(outAt ? { empty: pointOf(outAt, 100).x } : {}),
  };
};

export const PlanCharts = { of };
