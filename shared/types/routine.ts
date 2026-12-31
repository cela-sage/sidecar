import z from "zod";
import type { Reminder } from "./wait.ts";

export const Weekday = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export type Weekday = (typeof Weekday)[number];

export const Happening = ["check.fails", "pull.opened", "ticket.done"] as const;
export type Happening = (typeof Happening)[number];

const TIMES_A_DAY = 24;
const Clock = z.iso.time({ precision: -1, error: "a time is written as 09:00" });

export const RoutineTimes = z.object({
  event: z.literal("time.comes"),
  at: z.array(Clock).min(1).max(TIMES_A_DAY),
  on: z.array(z.enum(Weekday)).min(1).optional(),
  date: z.int().min(1).max(31).optional(),
});
export type RoutineTimes = z.infer<typeof RoutineTimes>;

export const RoutineStart = z.discriminatedUnion("event", [
  RoutineTimes,
  z.object({ event: z.enum(Happening), of: z.string().trim().min(1) }),
]);
export type RoutineStart = z.infer<typeof RoutineStart>;

export const RoutineRun = z.object({
  at: z.number(),
  line: z.string(),
  said: z.string().optional(),
  isOver: z.boolean().optional(),
});
export type RoutineRun = z.infer<typeof RoutineRun>;

export const Routine = z.object({
  id: z.string(),
  key: z.string(),
  project: z.string().optional(),
  title: z.string(),
  about: z.string(),
  start: RoutineStart,
  since: z.number(),
  mark: z.string(),
  isPaused: z.boolean().optional(),
  runs: z.array(RoutineRun),
});
export type Routine = z.infer<typeof Routine>;

export const RoutineAct = ["pause", "resume", "run", "stop"] as const;
export type RoutineAct = (typeof RoutineAct)[number];

export interface RoutineView extends Routine {
  when: string;
  next?: number;
}

export interface ComingUp {
  reminders: Reminder[];
  routines: RoutineView[];
}
