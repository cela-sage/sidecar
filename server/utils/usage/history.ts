import { createHash } from "node:crypto";
import { and, gt, lt } from "drizzle-orm";
import { db } from "../../db/index.ts";
import { limitCurves } from "../../db/schema.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { LimitCurve, PlanReading, RateLimit } from "../../../shared/types/usage.ts";

// The account's id holds the email, and the history only has to tell two accounts apart.
const unnamed = (account: string): string => createHash("sha256").update(account).digest("hex").slice(0, 16);

// A curve keeps the time of its first point for as long as it grows.
const isGrowing = (was: RateLimit, limits: RateLimit[]): boolean =>
  limits.some(
    ({ kind, marks, model }) => kind === was.kind && model === was.model && marks?.[0]?.at === was.marks?.[0]?.at,
  );

export interface Replaced {
  was: PlanReading;
  now: PlanReading;
}

/** Keeps each curve that the next reading no longer grows, whatever ended it. */
const keep = ({ now, was }: Replaced): void => {
  const account = was.account ?? now.account;
  for (const limit of was.limits) {
    const { kind, marks = [], model = "", percentUsed, resetsAt = "" } = limit;
    const [first] = marks;
    if (!first || isGrowing(limit, now.limits)) continue;
    const curve = { startedAt: first.at, kind, model, endsAt: Date.parse(resetsAt), percentUsed, marks };
    db()
      .insert(limitCurves)
      .values({ ...curve, ...(account ? { account: unnamed(account) } : {}) })
      .onConflictDoNothing()
      .run();
  }
};

export interface Range {
  from: number;
  to: number;
}

/** Every kept curve that touches the range, the oldest first. */
const within = ({ from, to }: Range): LimitCurve[] =>
  db()
    .select()
    .from(limitCurves)
    .where(and(lt(limitCurves.startedAt, to), gt(limitCurves.endsAt, from)))
    .orderBy(limitCurves.startedAt)
    .all()
    .map(({ account, model, ...curve }) => ({ ...curve, ...filled({ account: account ?? "", model }) }));

export const LimitHistory = { keep, within };
