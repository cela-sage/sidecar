import type { Step } from "./step.ts";

export interface ShotState {
  /** The window is full screen, so the app draws no room for the traffic lights. */
  fullScreen?: boolean;
  id: string;
  screen: string;
  state: string;
  path: string;
  steps?: Step[];
  storage?: Record<string, string>;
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
