import { isDeepStrictEqual } from "node:util";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import type { PlanEstimate, PlanReading, PlanSpend, RateLimit } from "../../../shared/types/usage.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { PlanHeld } from "../../../shared/utils/rate-limits.ts";
import { Account } from "../account.ts";
import { Control } from "../claude/control.ts";
import { LimitMarks } from "./marks.ts";
import { Spent } from "./spent.ts";

const KIND = "plan";
const KEY = "account";
const FRESH_MS = 5 * 60_000;
const TICK_MS = 60_000;

type Hear = (reading: PlanReading) => void;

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

const watchers = new Set<Hear>();
let askedAt = 0;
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

/** What the account has now, or nothing where the answer says nothing new about it. */
const readingOf = async (answer: Answer): Promise<PlanReading | undefined> => {
  const { rate_limits: plan, rate_limits_available: hasLimits, subscription_type: subscription } = answer;
  if (hasLimits === false) return { limits: [], ...(subscription ? {} : filled({ estimate: await estimated() })) };
  if (!plan || isOld(plan)) return undefined;
  return { limits: limitsOf(plan), ...filled({ spend: spendOf(plan.extra_usage) }) };
};

const held = (): PlanReading => Documents.get({ kind: KIND, key: KEY, schema: PlanHeld }) ?? { limits: [] };

const tell = (told: PlanReading): void => {
  const was = held();
  const reading = { ...told, limits: LimitMarks.add(told.limits, was.limits) };
  if (isDeepStrictEqual(was, reading)) return;
  Documents.put({ kind: KIND, key: KEY, value: reading });
  for (const hear of watchers) hear(reading);
};

/** A conversation says only how far its limits moved, so what else the account has stays as the account told it. */
const moved = (rateLimits: RateLimit[]): void => {
  if (!rateLimits.length) return;
  const { limits, spend } = held();
  const kinds = new Set(rateLimits.map(({ kind }) => kind));
  tell({ limits: [...limits.filter(({ kind }) => !kinds.has(kind)), ...rateLimits], ...filled({ spend }) });
};

const ask = async (): Promise<void> => {
  const request = { subtype: "get_usage", skip_behaviors: true };
  const reading = await readingOf(await Control.ask({ request, shape: Answer }));
  if (reading) tell(reading);
};

const recount = async (): Promise<void> => {
  if (!held().estimate) return;
  const estimate = await Spent.count();
  if (held().estimate) tell({ limits: [], estimate });
};

const failed = (error: unknown): void => console.error("[usage] could not read what the plan has left", error);

// Another computer uses the same account, so it is asked again even while conversations here say how far the limits moved.
const refresh = (): void => {
  const isDue = Date.now() - askedAt >= FRESH_MS;
  if (isDue) askedAt = Date.now();
  void (isDue ? ask() : recount()).catch(failed);
};

const start = (): (() => void) => {
  const ticking = setInterval(refresh, TICK_MS);
  const unfollow = Events.follow(["account.changed"], () => {
    askedAt = 0;
    refresh();
  });
  return () => {
    clearInterval(ticking);
    unfollow();
  };
};

/** Tells what the plan has now and as it moves, and keeps it fresh until the last one watching leaves. */
const watch = (hear: Hear): (() => void) => {
  watchers.add(hear);
  hear(held());
  refresh();
  stop ??= start();
  return () => {
    watchers.delete(hear);
    if (watchers.size) return;
    stop?.();
    stop = undefined;
  };
};

export const Plan = { held, moved, watch };
