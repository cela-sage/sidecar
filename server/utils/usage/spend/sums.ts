import { and, getColumns, gte, lt } from "drizzle-orm";
import { omit, sortBy } from "es-toolkit";
import { db } from "../../../db/index.ts";
import { spendHours } from "../../../db/schema.ts";
import type { SpendGroup, SpendStep, SpendSum } from "../../../../shared/types/usage.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Faces } from "../../conversation/list/avatar.ts";
import { Moves } from "../../conversation/list/move.ts";
import type { Range } from "../history.ts";

export interface SpendAsk extends Range {
  by: SpendStep;
  group: SpendGroup;
}

type Hour = Omit<typeof spendHours.$inferSelect, "replies">;

const MONDAY = 1;
const DAYS = 7;

const dayOf = (hour: number, back = 0): number => {
  const at = new Date(hour);
  return new Date(at.getFullYear(), at.getMonth(), at.getDate() - back).getTime();
};

// By the calendar and never by 24 hours, since the day a clock changes is shorter or longer.
const STARTS: Record<SpendStep, (hour: number) => number> = {
  hour: (hour) => hour,
  day: (hour) => dayOf(hour),
  week: (hour) => dayOf(hour, (new Date(hour).getDay() - MONDAY + DAYS) % DAYS),
};

const added = (sum: SpendSum, row: Hour): SpendSum => ({
  ...sum,
  output: sum.output + row.output,
  newInput: sum.newInput + row.input + row.writtenShort + row.writtenLong,
  cacheReads: sum.cacheReads + row.cacheReads,
  usd: sum.usd + (row.usd ?? 0),
  ...filled({ hasUnpriced: sum.hasUnpriced || typeof row.usd !== "number" }),
  workedMs: sum.workedMs + row.workedMs,
});

const of = ({ by, from, group, to }: SpendAsk): SpendSum[] => {
  const latest = Moves.follow();
  const names = Faces.names();
  const named: Record<SpendGroup, (row: Hour) => Pick<SpendSum, "name" | "of">> = {
    agent: ({ conversation }) => {
      const key = latest(conversation);
      return { of: key, ...filled({ name: names[key] }) };
    },
    model: ({ model }) => ({ of: model }),
    project: ({ project }) => filled({ of: project ?? "" }),
  };
  const rows = db()
    .select(omit(getColumns(spendHours), ["replies"]))
    .from(spendHours)
    .where(and(gte(spendHours.hour, from), lt(spendHours.hour, to)))
    .orderBy(spendHours.hour)
    .all();
  const sums = new Map<string, SpendSum>();
  for (const row of rows) {
    const whose = named[group](row);
    const at = STARTS[by](row.hour);
    const key = `${at} ${whose.of}`;
    const sum = sums.get(key) ?? { at, output: 0, newInput: 0, cacheReads: 0, usd: 0, workedMs: 0 };
    sums.set(key, added({ ...sum, ...whose }, row));
  }
  return sortBy([...sums.values()], ["at", (sum) => -sum.usd]);
};

export const SpendSums = { of };
