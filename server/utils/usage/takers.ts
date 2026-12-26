import { orderBy, sumBy } from "es-toolkit";
import { Pace } from "../../../lib/pace.ts";
import type { PlanTaker } from "../../../shared/types/usage.ts";
import { LIMIT_MS, type LimitKind } from "../../../shared/utils/plan.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "../team/seating.ts";
import { Plan } from "./plan.ts";
import { Spent } from "./spent.ts";

const MOST = 3;
const LEAST = 0.05;
const KEPT_MS = 30_000;

const counted = Pace.kept<Promise<PlanTaker[]>>(KEPT_MS);

const agentOf = (key: string): string | undefined => {
  const latest = Moves.latest(key);
  return Seating.of(latest) ? latest : undefined;
};

const count = async (kind: LimitKind): Promise<PlanTaker[]> => {
  const limit = Plan.held().limits.find((one) => one.kind === kind);
  const ends = Date.parse(limit?.resetsAt ?? "");
  if (!limit || !ends) return [];
  const spent = [...(await Spent.byConversation(ends - LIMIT_MS[kind]))];
  const all = sumBy(spent, ([, usd]) => usd);
  const takers = [...Map.groupBy(spent, ([key]) => agentOf(key))].flatMap(([key, theirs]) =>
    key ? [{ key, percentUsed: (sumBy(theirs, ([, usd]) => usd) / all) * limit.percentUsed }] : [],
  );
  return orderBy(takers, ["percentUsed"], ["desc"]);
};

/** What each agent used of a limit since it started, the most first. Claude Code tells only the total, which is split by what each conversation on this Mac cost at list prices. */
const all = (kind: LimitKind): Promise<PlanTaker[]> => counted.of(kind, () => count(kind));

/** The few who used most of a limit. */
const of = async (kind: LimitKind): Promise<PlanTaker[]> => {
  const percent = Plan.held().limits.find((one) => one.kind === kind)?.percentUsed ?? 0;
  return (await all(kind)).filter(({ percentUsed }) => percentUsed >= percent * LEAST).slice(0, MOST);
};

export const PlanTakers = { of };
