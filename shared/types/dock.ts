import z from "zod";
import type { RunStatus } from "./run.ts";

export const DockKind = ["shell", "session", "run"] as const;
export type DockKind = (typeof DockKind)[number];

export interface DockTab {
  id: string;
  project: string;
  kind: DockKind;
  title: string;
  key?: string;
  window?: string;
  config?: string;
  task?: string;
  status?: RunStatus;
  failing?: string[];
}

/** How big a terminal may be drawn. */
export const DockSize = z.object({
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300),
});
export type DockSize = z.infer<typeof DockSize>;
