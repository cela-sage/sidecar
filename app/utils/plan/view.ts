import { maxBy } from "es-toolkit";
import type { PlanEstimate, PlanReading, PlanSpend, RateLimit } from "~~/shared/types/usage";
import { isLimitKind, LIMIT_MS, LIMIT_TIGHT, type LimitKind } from "~~/shared/utils/plan";
import { PlanCharts, type PlanChart } from "./chart.ts";

interface LimitName {
  name: string;
  /** How much of its time has to pass, and how much of it has to be used, before its pace says something. */
  paced: { passed: number; used: number };
  isBack: string;
}

const LIMITS: Record<LimitKind, LimitName> = {
  five_hour: { name: "5 hours", paced: { passed: 0.1, used: 0 }, isBack: "your 5 hours are back" },
  seven_day: { name: "Week", paced: { passed: 0.1, used: 80 }, isBack: "your week is back" },
};

/** How much of the week a model may take at most. */
const PARTS = { fable: 0.5 };

const USES = [
  { from: LIMIT_TIGHT / 100, use: "careful", advice: "Almost out, go easy." },
  { from: 0.75, use: "slow", advice: "Slow down to make it last." },
] as const;
export type PlanUse = "calm" | (typeof USES)[number]["use"];

const MONTH_PACED = { passed: 0.1, used: 80 };

export interface PlanLine {
  id: string;
  name: string;
  value: string;
  /** From 0 to 1, missing where there is no limit to fill. */
  share?: number;
  /** How much of the week it may take at most, for a model with a part of its own. */
  part?: number;
  about?: string;
  aside?: string;
  /** It is used up, or will be before it starts again. */
  isTight: boolean;
  /** The strip already says how much of it is used. */
  isInStrip?: true;
  chart?: PlanChart;
}

/** One line of the menu the strip opens. */
export interface PlanRow {
  id: string;
  name: string;
  detail?: string;
  value?: string;
  share?: number;
  part?: number;
  isTight: boolean;
  chart?: PlanChart;
}

/** One that stands in the strip itself, with its percentage. */
export interface PlanBar {
  id: string;
  label: string;
  share: number;
}

export interface PlanView {
  lines: PlanLine[];
  bars: PlanBar[];
  /** What the strip says of an account with nothing to fill a bar. */
  says?: string;
  /** What the fullest one asks of the user, missing while there is plenty and once it is used up. */
  advice?: string;
  isEstimate: boolean;
}

interface Pace {
  percent: number;
  start: number;
  end: number;
  now: number;
  paced: { passed: number; used: number };
}

interface LimitLine extends PlanLine {
  kind: LimitKind;
  back?: number;
}

const stepOf = (share: number): (typeof USES)[number] | undefined => USES.find(({ from }) => share >= from);

const useOf = (share = 0): PlanUse => stepOf(share)?.use ?? "calm";

const adviceOf = (bars: PlanBar[]): string | undefined => {
  const share = Math.max(0, ...bars.map((one) => one.share));
  return share < 1 ? stepOf(share)?.advice : undefined;
};

/** What the strip leaves out: when a limit in it starts again or runs out, and how much of anything else is used. */
const rows = ({ lines }: PlanView): PlanRow[] =>
  lines.flatMap(({ about, aside, chart, id, isInStrip, isTight, name, part, share, value }): PlanRow[] => {
    const row = { id, name, isTight };
    if (isInStrip) return about ? [{ ...row, ...filled({ chart, detail: aside }), value: about }] : [];
    return [{ ...row, value, ...(about ? { detail: about } : { share, ...filled({ part }) }) }];
  });

const outAt = ({ end, now, paced, percent, start }: Pace): number | undefined => {
  const passed = (now - start) / (end - start);
  if (percent <= 0 || percent >= 100 || percent < paced.used || passed < paced.passed) return undefined;
  const at = start + ((now - start) * 100) / percent;
  return at < end ? at : undefined;
};

const momentOf = (at: number, now: number): string => `${When.isToday(at, now) ? "at " : ""}${When.coming(at, now)}`;

const aboutLimit = ({ back, now, out, percent }: { back?: number; now: number; out?: number; percent: number }) => {
  if (!back) return { about: "Starts with your next message" };
  if (back <= now) return { about: "Just started again" };
  if (percent >= 100) return { about: `Back ${momentOf(back, now)}` };
  if (out) return { about: `Runs out ${momentOf(out, now)}`, aside: `Back ${momentOf(back, now)}` };
  return { about: `Resets ${momentOf(back, now)}` };
};

/** One of the plan's limits, where one that started again since it was read counts from nothing until the next reading. */
const limitLine = ({ kind, marks, percentUsed, resetsAt }: RateLimit & { kind: LimitKind }, now: number): LimitLine => {
  const { name, paced } = LIMITS[kind];
  const ms = LIMIT_MS[kind];
  const back = Date.parse(resetsAt ?? "") || undefined;
  const percent = back && back <= now ? 0 : percentUsed;
  const out = back ? outAt({ end: back, now, paced, percent, start: back - ms }) : undefined;
  return {
    id: kind,
    kind,
    name,
    value: `${Math.round(percent)}% used`,
    share: percent / 100,
    ...aboutLimit({ back, now, out, percent }),
    ...filled({ back }),
    ...(back && back > now
      ? { chart: PlanCharts.of({ end: back, now, percent, start: back - ms, ...filled({ marks, out }) }) }
      : {}),
    isTight: percent >= 100 || !!out,
    isInStrip: true,
  };
};

/** Claude Code counts a model against its own part of the week, so its use reads as a share of the week beside that part. */
const usedOf = (share: number, part = 1): string => {
  const used = `${Math.round(share * part * 100)}%`;
  return part < 1 ? `${used} of ${part * 100}%` : used;
};

const modelLine = ({ model = "", percentUsed }: RateLimit): PlanLine => {
  const share = percentUsed / 100;
  const part = Object.entries(PARTS).find(([name]) => model.toLowerCase().includes(name))?.[1];
  return {
    id: `model:${model}`,
    name: `${model} this week`,
    value: `${usedOf(share, part)} used`,
    share,
    ...filled({ part }),
    isTight: share >= 1,
  };
};

const spentOf = ({ currency, limit, used }: PlanSpend): string => {
  const cap = limit && Count.paid(limit, currency);
  if (typeof used !== "number") return cap ? `Up to ${cap}` : "On";
  return cap ? `${Count.paid(used, currency)} of ${cap}` : Count.paid(used, currency);
};

const leftOf = ({ currency, limit = 0, used = 0 }: PlanSpend): string =>
  `${Count.paid(Math.max(limit - used, 0), currency)} left`;

/** Usage credits beside a plan's limits, which are what goes on once one of them is used up. */
const creditsLine = (spend: PlanSpend, out?: LimitLine): PlanLine => {
  const { limit, used = 0 } = spend;
  const isSpent = !!limit && used >= limit;
  const free = out ? `In use until ${LIMITS[out.kind].isBack}` : "For when a limit is used up";
  return {
    id: "credits",
    name: "Usage credits",
    value: spentOf(spend),
    ...(limit ? { share: used / limit } : {}),
    about: isSpent ? "All spent this month" : free,
    isTight: isSpent,
  };
};

/** The month of an account that pays by use, which may have a spending limit. */
const monthLine = (spend: PlanSpend, now: number): PlanLine => {
  const { limit, used = 0 } = spend;
  const line = { id: "month", name: "This month", value: spentOf(spend), isInStrip: true } as const;
  if (!limit) return { ...line, about: "No spending limit", isTight: false };
  const day = new Date(now);
  const start = new Date(day.getFullYear(), day.getMonth()).getTime();
  const end = new Date(day.getFullYear(), day.getMonth() + 1).getTime();
  const share = used / limit;
  if (share >= 1) return { ...line, share, about: `Back ${When.day(end)}`, isTight: true };
  const out = outAt({ end, now, paced: MONTH_PACED, percent: share * 100, start });
  if (!out) return { ...line, share, about: leftOf(spend), isTight: false };
  return { ...line, share, about: `Runs out ${When.day(out)}`, aside: leftOf(spend), isTight: true };
};

const estimateView = ({ month, today }: PlanEstimate): PlanView => ({
  lines: [
    { id: "today", name: "Today", value: Count.paid(today), isTight: false, isInStrip: true },
    { id: "month", name: "This month", value: Count.paid(month), isTight: false },
  ],
  bars: [],
  says: `${Count.paid(today)} today`,
  isEstimate: true,
});

const monthView = (spend: PlanSpend, now: number): PlanView => {
  const line = monthLine(spend, now);
  const { id, share = 0, value } = line;
  if (!spend.limit) return { lines: [line], bars: [], says: `${value} this month`, isEstimate: false };
  return { lines: [line], bars: [{ id, label: value, share }], isEstimate: false };
};

const limitsView = ({ limits, spend }: PlanReading, now: number): PlanView => {
  const known = limits.flatMap(({ kind, ...limit }) => (isLimitKind(kind) ? [limitLine({ ...limit, kind }, now)] : []));
  const bars = Object.keys(LIMITS).flatMap((kind) => known.find((one) => one.id === kind) ?? []);
  const out = maxBy(
    bars.filter(({ share = 0 }) => share >= 1),
    (one) => one.back ?? 0,
  );
  const models = limits.filter(({ model }) => model).map(modelLine);
  const credits = spend && creditsLine(spend, out);
  return {
    lines: [...bars, ...models, ...(credits ? [credits] : [])],
    bars: bars.map(({ id, name, share = 0 }) => ({ id, label: name, share })),
    isEstimate: false,
  };
};

/** The plan's limit that is closest to its end. */
const fullest = ({ bars }: PlanView): PlanBar | undefined => maxBy(bars, ({ share }) => share);

/** What the strip and its panel say of the account, with a line for each thing it has and none for what it lacks. */
const view = (reading: PlanReading, now: number): PlanView => {
  if (reading.estimate) return estimateView(reading.estimate);
  const { limits, spend } = reading;
  const seen = spend && !limits.length ? monthView(spend, now) : limitsView(reading, now);
  return { ...seen, ...filled({ advice: adviceOf(seen.bars) }) };
};

/** The longest stretch the account counts, its week or its month. */
const longest = ({ lines }: PlanView): PlanLine | undefined =>
  lines.find(({ id }) => id === "seven_day" || id === "month");

export const Plan = { fullest, longest, rows, usedOf, useOf, view };
