import { orderBy, sumBy } from "es-toolkit";
import { Pace } from "../../../lib/pace.ts";
import { LIMIT_MS, type LimitKind } from "../../../shared/utils/plan.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "../team/seating.ts";
import { Plan } from "./plan.ts";
import { Spent } from "./spent.ts";

const MOST = 3;
const LEAST = 0.05;
const KEPT_MS = 30_000;

const counted = Pace.kept<Promise<string[]>>(KEPT_MS);

const agentOf = (key: string): string | undefined => {
  const latest = Moves.latest(key);
  return Seating.of(latest) ? latest : undefined;
};

const count = async (kind: LimitKind): Promise<string[]> => {
  const limit = Plan.held().limits.find((one) => one.kind === kind);
  const ends = Date.parse(limit?.resetsAt ?? "");
  if (!ends) return [];
  const spent = [...(await Spent.byConversation(ends - LIMIT_MS[kind]))];
  const least = sumBy(spent, ([, usd]) => usd) * LEAST;
  const takers = [...Map.groupBy(spent, ([key]) => agentOf(key))].flatMap(([key, theirs]) =>
    key ? [{ key, usd: sumBy(theirs, ([, usd]) => usd) }] : [],
  );
  return orderBy(
    takers.filter(({ usd }) => usd >= least),
    ["usd"],
    ["desc"],
  )
    .slice(0, MOST)
    .map(({ key }) => key);
};

/** The few agents who used most of a limit since it started, the most first. Claude Code tells only the total, so they are ranked by what their conversations on this Mac cost at list prices. */
const of = (kind: LimitKind): Promise<string[]> => counted.of(kind, () => count(kind));

export const PlanTakers = { of };
