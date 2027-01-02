import z from "zod";
import { Place } from "./place.ts";

export interface DesktopHello {
  token: string;
}

export interface StillNeeded {
  awake: string[];
  commands: number;
  resuming: number;
  resumesAt?: number;
  starting: number;
  startsAt?: number;
  waiting: number;
}

const MenuBarLine = z.object({ label: z.string(), place: Place.optional() });
export type MenuBarLine = z.infer<typeof MenuBarLine>;

export const MenuBarSeen = z.object({ isShown: z.boolean(), lines: z.array(MenuBarLine), waiting: z.number() });
export type MenuBarSeen = z.infer<typeof MenuBarSeen>;
