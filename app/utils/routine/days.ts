import { groupBy, sortBy } from "es-toolkit";
import type { ComingUp, RoutineRun, RoutineView } from "~~/shared/types/routine";
import type { Reminder } from "~~/shared/types/wait";
import { RoutineWords } from "~~/shared/utils/routine";
import { When } from "~~/shared/utils/when";

export type Coming = { id: string; at?: number } & (
  { kind: "reminder"; reminder: Reminder } | { kind: "routine"; routine: RoutineView; ran?: RoutineRun }
);

export interface ComingDay {
  name: string;
  items: Coming[];
}

export interface ComingRow {
  id: string;
  key: string;
  next: string;
  pace: string;
  title: string;
  project?: string;
}

const HAPPENS = "When it happens";
const PAUSED = "Paused";
const LAST = [HAPPENS, PAUSED];

const saidOf = ({ isOver, said }: RoutineRun): string => said ?? (isOver ? "Nothing new" : "Working on it");

const ofRoutine = (routine: RoutineView, now: number): Coming => {
  const last = routine.runs.at(-1);
  const ran = last && When.isToday(last.at, now) ? last : undefined;
  const isAgainToday = !!routine.next && When.isToday(routine.next, now);
  const at = ran && routine.next && !isAgainToday ? ran.at : routine.next;
  return { id: routine.id, kind: "routine", routine, ...filled({ at, ran }) };
};

const dayOf = (one: Coming, now: number): string => {
  if (one.kind === "routine" && one.routine.isPaused) return PAUSED;
  return one.at ? When.ahead(one.at, now) : HAPPENS;
};

/** What comes, nearest day first, with what ran today still under today and what has no day at the end. */
const of = ({ reminders, routines }: ComingUp, now: number): ComingDay[] => {
  const items = sortBy(
    [
      ...routines.map((routine) => ofRoutine(routine, now)),
      ...reminders.map((reminder): Coming => ({ at: reminder.at, id: reminder.id, kind: "reminder", reminder })),
    ],
    [({ at = Infinity }) => at],
  );
  const days = Object.entries(groupBy(items, (one) => dayOf(one, now)));
  return sortBy(
    days.map(([name, own]) => ({ items: own, name })),
    [({ name }) => LAST.indexOf(name)],
  );
};

const nextOf = ({ isPaused, next }: RoutineView, now = Date.now()): string => {
  if (isPaused) return "paused";
  if (!next) return "";
  const day = When.ahead(next, now);
  return When.isToday(next, now) || day === "Tomorrow" ? `next ${day.toLowerCase()}` : `next on ${day}`;
};

const lineOf = (routine: RoutineView): string => [routine.when, nextOf(routine)].filter(Boolean).join(", ");

const underOf = (one: Extract<Coming, { kind: "routine" }>): string =>
  one.ran ? saidOf(one.ran) : RoutineWords.paceOf(one.routine.start);

const soonOf = (at: number, now: number): string => `${When.ahead(at, now)} ${When.clock(at)}`;

const standsOf = ({ isPaused, next, runs }: RoutineView, now: number): string => {
  const last = runs.at(-1);
  if (last && !last.isOver) return saidOf(last);
  if (isPaused) return PAUSED;
  return next ? soonOf(next, now) : HAPPENS;
};

const rowOf = (one: Coming, now: number): ComingRow => {
  if (one.kind === "reminder") {
    const { about, at, id, key, project } = one.reminder;
    return { id, key, next: soonOf(at, now), pace: "Once", title: about, ...filled({ project }) };
  }
  const { id, key, project, start, title } = one.routine;
  return { id, key, next: standsOf(one.routine, now), pace: RoutineWords.paceOf(start), title, ...filled({ project }) };
};

/** The same as one list, nearest first. */
const rows = (coming: ComingUp, now: number): ComingRow[] =>
  of(coming, now).flatMap(({ items }) => items.map((one) => rowOf(one, now)));

export const ComingDays = { lineOf, of, rows, saidOf, underOf };
