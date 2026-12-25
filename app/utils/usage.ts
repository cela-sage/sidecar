import { minBy } from "es-toolkit";
import type { MeasuredCompaction, RateLimit } from "~~/shared/types/usage";
import { When } from "../../shared/utils/when.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const PACE_AFTER = 0.1;

const WINDOWS = {
  five_hour: { name: "5-hour limit", ms: 5 * HOUR, isPaced: true, hasFable: false },
  seven_day: { name: "Weekly limit", ms: 7 * DAY, isPaced: false, hasFable: true },
} as const;

export interface PlanRow {
  kind: keyof typeof WINDOWS;
  name: string;
  percent: number;
  resetsAt: number;
  hitsAt?: number;
  hasFable: boolean;
  fable: number;
}

const isKnown = (kind: string): kind is PlanRow["kind"] => Object.hasOwn(WINDOWS, kind);

const span = (ms: number, minuteWord = "minutes"): string => {
  const minutes = Math.max(1, Math.round(ms / MINUTE));
  if (minutes < 60) return `${minutes} ${minuteWord}`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}`;
  const days = Math.round(ms / DAY);
  return `${days} ${days === 1 ? "day" : "days"}`;
};

const until = (ms: number): string => `in ${span(ms, "min")}`;

const hitOf = ({ percent, resetsAt, ms, now }: { percent: number; resetsAt: number; ms: number; now: number }) => {
  const start = resetsAt - ms;
  const elapsed = now - start;
  if (percent <= 0 || percent >= 100 || elapsed < ms * PACE_AFTER) return undefined;
  const hitsAt = start + (elapsed * 100) / percent;
  return hitsAt < resetsAt ? hitsAt : undefined;
};

// Fable draws half of what the week has used, and its allowance stops at half of the week.
const fableOf = (percentUsed: number): number => Math.round(Math.min(percentUsed / 2, 50));

/** The plan's limits, where one that has reset since it was read counts from nothing until the next reading. */
const rows = (limits: RateLimit[], now: number): PlanRow[] =>
  limits.flatMap(({ kind, percentUsed, resetsAt }) => {
    const reset = Date.parse(resetsAt ?? "");
    if (!isKnown(kind) || Number.isNaN(reset)) return [];
    const { name, ms, isPaced, hasFable } = WINDOWS[kind];
    const used = reset > now ? percentUsed : 0;
    const hitsAt = isPaced ? hitOf({ percent: used, resetsAt: reset, ms, now }) : undefined;
    return [{ kind, name, percent: Math.round(used), resetsAt: reset, hitsAt, hasFable, fable: fableOf(used) }];
  });

const resetAt = ({ resetsAt }: PlanRow, now: number): string =>
  `${resetsAt > now ? "Resets" : "Reset"} ${When.stamp(resetsAt, now)}`;

const reset = (row: PlanRow, now: number): string =>
  row.resetsAt > now ? `${resetAt(row, now)} · ${until(row.resetsAt - now)}` : resetAt(row, now);

const tip = (row: PlanRow, now: number): string => {
  if (row.hitsAt) return `${resetAt(row, now)} · runs out ${When.clock(row.hitsAt)} at this pace`;
  return row.hasFable && row.fable ? `${resetAt(row, now)} · Fable ${row.fable}% of 50%` : reset(row, now);
};

/** What a limit's row says beside its name: when it starts again, and how the use so far compares with it. */
const about = (row: PlanRow, now: number): string => {
  if (row.resetsAt <= now) return "just reset";
  const left = row.resetsAt - now;
  const back = `resets ${left < DAY ? until(left) : When.stamp(row.resetsAt, now)}`;
  if (row.hitsAt) return `${back}, runs out ${When.clock(row.hitsAt)} at this pace`;
  return row.hasFable && row.fable ? `${back}, Fable ${row.fable}% of 50%` : back;
};

const kilo = (tokens: number): string => {
  if (tokens >= 1_000_000) return `${Number((tokens / 1_000_000).toFixed(1))}M`;
  return tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens);
};

// The mod's record and the transcript's summary row are written within moments of each other.
const MEASURED_WITHIN_MS = MINUTE;

export interface UsageCompactedOptions {
  compaction: { at: number; sizes?: { before: number; after: number }; text: string };
  measured?: MeasuredCompaction[];
}

const compacted = ({ compaction: { at, sizes, text }, measured = [] }: UsageCompactedOptions): string => {
  const awayFrom = (one: MeasuredCompaction): number => Math.abs(one.at - at);
  const nearest = minBy(measured, awayFrom);
  const shown = nearest && awayFrom(nearest) <= MEASURED_WITHIN_MS ? nearest : sizes;
  return shown ? `${text} · ${kilo(shown.before)} → ${kilo(shown.after)} · ${When.stamp(at)}` : text;
};

export const Usage = { about, compacted, kilo, reset, rows, tip };
