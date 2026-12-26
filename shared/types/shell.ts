export const ShellState = ["running", "landing", "landed", "missed", "restarted"] as const;
export type ShellState = (typeof ShellState)[number];

export interface ShellRun {
  id: string;
  key: string;
  command: string;
  /** The message it is attached to. */
  message?: string;
  startedAt: number;
  state: ShellState;
  /** The end of what it printed. */
  printed?: string;
  exit?: number;
  ms?: number;
}
