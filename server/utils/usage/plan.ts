import { isDeepStrictEqual } from "node:util";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { db } from "../../db/index.ts";
import type { PlanEstimate, PlanReading, PlanSpend, RateLimit } from "../../../shared/types/usage.ts";
import { Env } from "../../../lib/env.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { PlanHeld } from "../../../shared/utils/rate-limits.ts";
import { Account } from "../account.ts";
import { Control } from "../claude/control.ts";
import { Alarms } from "../event/alarm.ts";
import { LimitHistory } from "./history.ts";
import { Spent } from "./spent.ts";
import { LimitWindow } from "./window.ts";

const KIND = "plan";
const KEY = "account";
const DUE = { topic: "plan.due", key: "" } as const;

type Hear = (reading: PlanReading) => void;

interface Asked {
  at: number;
  isRefused: boolean;
}

// external contract: null stands for what Claude Code does not know
const Used = z.object({
  utilization: z.number().nullish(),
  utilization_precise: z.number().nullish(),
  resets_at: z.string().nullish(),
});

const Credits = z.object({
  is_enabled: z.boolean(),
  monthly_limit: z.number().nullish(),
  used_credits: z.number().nullish(),
  currency: z.string().nullish(),
});

const Limits = z.object({
  five_hour: Used.nullish(),
  seven_day: Used.nullish(),
  model_scoped: z.array(Used.extend({ display_name: z.string() })).nullish(),
  extra_usage: Credits.nullish(),
  limits: z.array(z.unknown()).nullish(),
});
type Limits = z.infer<typeof Limits>;

const Answer = z.object({
  subscription_type: z.string().nullish(),
  rate_limits_available: z.boolean().optional(),
  rate_limits: Limits.nullish(),
});
type Answer = z.infer<typeof Answer>;

const NEVER: Asked = { at: 0, isRefused: false };

const watchers = new Set<Hear>();
let asked = NEVER;
let stop: (() => void) | undefined;

const limitOf = (kind: string, used: Limits["five_hour"]): RateLimit[] => {
  const percentUsed = used?.utilization_precise ?? used?.utilization;
  return typeof percentUsed === "number" ? [{ kind, percentUsed, ...filled({ resetsAt: used?.resets_at ?? "" }) }] : [];
};

const limitsOf = (plan: Limits): RateLimit[] => [
  ...limitOf("five_hour", plan.five_hour),
  ...limitOf("seven_day", plan.seven_day),
  ...(plan.model_scoped ?? []).flatMap((one) =>
    limitOf("model", one).map((limit) => ({ ...limit, model: one.display_name })),
  ),
];

// Claude Code counts money in the currency's smallest coin, and not every currency has a hundred of them.
const coinsIn = (currency: string): number => {
  const { maximumFractionDigits: digits = 2 } = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions();
  return 10 ** digits;
};

const spendOf = (credits: Limits["extra_usage"]): PlanSpend | undefined => {
  if (!credits?.is_enabled || credits.monthly_limit === 0) return undefined;
  const { currency, monthly_limit: limit, used_credits: used } = credits;
  const unit = currency || "USD";
  return {
    currency: unit,
    ...filled({ limit: (limit ?? 0) / coinsIn(unit) }),
    ...(typeof used === "number" ? { used: used / coinsIn(unit) } : {}),
  };
};

// A read the account refused is answered with figures up to a day old, and those come without the account's own rows in `limits`.
const isOld = ({ five_hour: hours, limits, seven_day: week }: Limits): boolean => !limits && !!(hours || week);

const estimated = async (): Promise<PlanEstimate | undefined> =>
  (await Account.read()).isSignedIn ? Spent.count() : undefined;

const readingOf = async (answer: Answer): Promise<PlanReading | undefined> => {
  const { rate_limits: plan, rate_limits_available: hasLimits, subscription_type: subscription } = answer;
  if (hasLimits === false) return { limits: [], ...(subscription ? {} : filled({ estimate: await estimated() })) };
  if (!plan || isOld(plan)) return undefined;
  return { limits: limitsOf(plan), ...filled({ spend: spendOf(plan.extra_usage) }) };
};

const held = (): PlanReading => Documents.get({ kind: KIND, key: KEY, schema: PlanHeld }) ?? { limits: [] };

// In one step, so a quit in between neither loses a finished curve nor keeps it twice.
const tell = (reading: PlanReading): void => {
  const was = held();
  if (isDeepStrictEqual(was, reading)) return;
  db().transaction(() => {
    LimitHistory.keep({ now: reading, was });
    Documents.put({ kind: KIND, key: KEY, value: reading });
  });
  for (const hear of watchers) hear(reading);
};

const sameAs =
  ({ kind, model }: RateLimit) =>
  (other: RateLimit): boolean =>
    other.kind === kind && other.model === model;

/** Figures an agent told of, for the account they are known to be of. */
const moved = (rateLimits: RateLimit[], id: string): void => {
  const { account = id, limits, spend } = held();
  const isOwn = account === id;
  const before = isOwn ? limits : [];
  const next = before.map((was) => {
    const now = rateLimits.find(sameAs(was));
    return now ? LimitWindow.heard(now, was) : was;
  });
  const news = rateLimits.filter((now) => !before.some(sameAs(now))).map((now) => LimitWindow.heard(now));
  if (rateLimits.length)
    tell({ limits: [...next, ...news], ...filled({ account: id, spend: isOwn ? spend : undefined }) });
};

// An answer that lands after a newer ask is about the past, and one the account changed under could be of either.
const ask = async (): Promise<void> => {
  const own: Asked = { at: Date.now(), isRefused: false };
  asked = own;
  const request = { subtype: "get_usage", skip_behaviors: true };
  const { id: first } = await Account.readNow();
  const answer = await Control.ask({ request, shape: Answer });
  const { id } = await Account.readNow();
  const reading = await readingOf(answer);
  if (asked !== own) return;
  if (id !== first) {
    asked = NEVER;
    return;
  }
  asked = { at: Date.now(), isRefused: !reading };
  if (!reading) return;
  const { account = id, limits } = held();
  const before = account === id ? limits : [];
  const next = reading.limits.map((now) => LimitWindow.read(now, { askedAt: own.at, was: before.find(sameAs(now)) }));
  tell({ ...reading, limits: next, ...filled({ account: id }) });
};

const recount = async (): Promise<void> => {
  if (!held().estimate) return;
  const estimate = await Spent.count();
  if (held().estimate) tell({ limits: [], estimate });
};

const failed = (error: unknown): void => console.error("[usage] could not read what the plan has left", error);

const dueAt = (afterMs: number): number => asked.at + (asked.isRefused ? Env.plan.refusedMs : afterMs);

const wait = (): void => {
  if (!watchers.size) return;
  const at = held().estimate ? Date.now() + Env.plan.recountMs : dueAt(Env.plan.everyMs);
  Alarms.set({ ...DUE, data: {}, at });
};

const refresh = async (afterMs: number): Promise<void> => {
  await (Date.now() >= dueAt(afterMs) ? ask() : recount()).catch(failed);
  wait();
};

// Anthropic refuses an account that is read every minute, so only the user looking at the limits reads this soon.
const looked = (): void => void refresh(Env.plan.lookedMs);

/** Has the account say its own figures, when an agent's could be of another one. */
const doubted = (): void => {
  if (Date.now() >= dueAt(Env.plan.everyMs)) void refresh(Env.plan.everyMs);
};

const start = (): (() => void) => {
  const unfollow = Events.follow(["account.changed", "plan.due"], (landed) => {
    if (landed.some(({ topic }) => topic === "account.changed")) asked = NEVER;
    void refresh(Env.plan.everyMs);
  });
  return () => {
    unfollow();
    Alarms.clear(DUE);
  };
};

const watch = (hear: Hear): (() => void) => {
  watchers.add(hear);
  hear(held());
  stop ??= start();
  looked();
  return () => {
    watchers.delete(hear);
    if (watchers.size) return;
    stop?.();
    stop = undefined;
  };
};

export const Plan = { doubted, held, looked, moved, watch };
