import z from "zod";
import type { Step } from "./step.ts";

/** Which seed folder a state needs: the first holds every state but those of a second project's Chief of Staff, the write seed's an edit to review, and readme/seed.sh's the README's invented project. */
export const SeedName = z.enum(["first", "two", "write", "readme"]);
export type SeedName = z.infer<typeof SeedName>;

export interface ShotState {
  /** The window is full screen, so the app draws no room for the traffic lights. */
  fullScreen?: boolean;
  id: string;
  screen: string;
  seed?: SeedName;
  state: string;
  path: string;
  steps?: Step[];
  storage?: Record<string, string>;
  moving?: string;
  widths?: number[];
}

export type Theme = "light" | "dark";

export interface Viewport {
  width: number;
  height: number;
}

// The two conversations every sweep server's seed holds, so all three areas shoot the same ones.
export const Seed = {
  conversation: "c71383a2",
  edits: "ef276508",
  project: "cela",
} as const;

// The second seed adds a Chief of Staff to its fourth project, an older one offline, and the third project's planning lead, whom the Chief's reply mentions.
export const SeedTwo = {
  chief: "5eed0005",
  // A reply about invoices that holds a code block and a table wider than the column, and a task list.
  invoices: "5eed0006",
  namedTitle: "Planning the anniversary weekend",
} as const;

// The write seed, sweep-try/seed-write.sh, holds Ren online with an edit to review, which no other seed has.
export const SeedWrite = {
  chief: "5eed0101",
  reviewer: "5eed0103",
} as const;
