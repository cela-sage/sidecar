import { isEqual } from "es-toolkit";
import { Refusal } from "../../../../lib/refusal.ts";
import type { DismissDetail, DismissKind, DismissRow } from "../../../../shared/types/asks.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { DismissReach, type DismissSeat, type Dismissable } from "./reach.ts";
import { DismissTargets } from "./targets.ts";

type Change = "removed" | "reach" | "self" | "goes";

interface Fresh {
  row: DismissRow;
  change?: Change;
}

interface FreshOptions {
  kind: DismissKind;
  row: DismissRow;
  seat?: DismissSeat;
  removed: string[];
}

export interface DismissRowsOptions {
  kind: DismissKind;
  given: string[];
  caller: DismissSeat;
}

export interface DismissAgain {
  rows: DismissRow[];
  line?: string;
}

const SAID: Record<Change, (name: string, asker: string) => string> = {
  removed: (name, asker) => `${name} was removed since ${asker} asked`,
  reach: (name, asker) => `${name} moved out of ${asker}'s reach since it asked`,
  self: (name, asker) => `${name} would now remove ${asker}, who asked`,
  goes: (name, asker) => `${name} changed since ${asker} asked`,
};

const keyOf = (target: Dismissable): string => {
  if (target.kind === "project") return target.key;
  return target.kind === "agent" ? target.session.key : target.file.slug;
};

/** Every conversation and team that goes with a row, in one order, so two looks at the same compare. */
const placesOf = ({ goes, teams = [] }: DismissRow): string[] => [...goes, ...teams.map(({ key }) => key)].toSorted();

const unlessRefused = <T>(make: () => T): T | Refusal => {
  try {
    return make();
  } catch (error) {
    if (error instanceof Refusal) return error;
    throw error;
  }
};

const rowsOf = ({ kind, given, caller }: DismissRowsOptions): DismissRow[] => {
  const resolved = given.map((one) => DismissTargets.resolve[kind](one, caller.project));
  const targets = [...new Map(resolved.map((target) => [keyOf(target), target])).values()];
  for (const target of targets) {
    const refusal = DismissReach.of(caller, target);
    if (refusal) throw new Refusal(refusal, 2);
  }
  const rows = targets.map((target) => DismissTargets.rowOf(target, caller.key));
  const self = caller.key;
  if (self && kind !== "project" && rows.some((row) => row.goes.includes(self)))
    throw new Refusal("this would remove you, so someone else runs it", 2);
  return rows;
};

const seatNow = ({ asker, project }: DismissDetail): DismissSeat | undefined => {
  const now = asker.key ? unlessRefused(() => DismissTargets.askerOf(asker.key ?? "")) : asker;
  const seat = unlessRefused(() => DismissTargets.callerOf(now instanceof Refusal ? asker : now, project));
  return seat instanceof Refusal ? undefined : seat;
};

const freshRow = ({ kind, row, seat, removed }: FreshOptions): Fresh => {
  if (row.gone) return { row };
  const target = unlessRefused(() => DismissTargets.resolve[kind](row.key, seat?.project));
  if (target instanceof Refusal) return { row: { ...row, gone: "removed already" }, change: "removed" };
  const next =
    seat && !DismissReach.of(seat, target) ? unlessRefused(() => DismissTargets.rowOf(target, seat.key)) : undefined;
  if (!next || next instanceof Refusal) return { row: { ...row, gone: "out of reach now" }, change: "reach" };
  if (seat?.key && kind !== "project" && next.goes.includes(seat.key))
    return { row: { ...row, gone: "it would remove the asker" }, change: "self" };
  const expected = row.goes.filter((one) => !removed.includes(one));
  const isSame = isEqual(placesOf({ ...row, goes: expected }), placesOf(next));
  if (isSame) return { row };
  const goes = [...row.goes.filter((one) => removed.includes(one)), ...next.goes];
  return { row: { ...row, goes, sub: next.sub, ...filled({ teams: next.teams }) }, change: "goes" };
};

const lineOf = (fresh: Fresh[], asker: string): string | undefined => {
  const changed = fresh.filter((one) => one.change);
  const [first] = changed;
  if (!first?.change) return undefined;
  const left = fresh.filter((one) => !one.row.gone).length;
  if (first.change === "goes") return `${SAID.goes(first.row.name, asker)}. Try again for what goes now.`;
  if (left) return `${SAID[first.change](first.row.name, asker)}. Try again for the other ${left}.`;
  const isAllRemoved = changed.length > 1 && changed.every((one) => one.change === "removed");
  const what = isAllRemoved
    ? `All ${changed.length} were removed since ${asker} asked`
    : SAID[first.change](first.row.name, asker);
  return `${what}, so nothing is left to remove.`;
};

const again = (detail: DismissDetail): DismissAgain => {
  const seat = seatNow(detail);
  const fresh = detail.rows.map((row) => freshRow({ kind: detail.target, row, seat, removed: detail.removed }));
  const line = lineOf(fresh, DismissTargets.actorOf(detail.asker));
  return { rows: fresh.map((one) => one.row), ...filled({ line }) };
};

export const DismissCheck = { again, placesOf, rowsOf };
