import type { Step } from "./step.ts";

export interface ShotState {
  id: string;
  state: string;
  path: string;
  steps?: Step[];
  storage: Record<string, string>;
}

export type Theme = "light" | "dark";

export interface Viewport {
  width: number;
  height: number;
}
