export const ShellState = ["running", "landing", "landed", "missed", "restarted"] as const;
export type ShellState = (typeof ShellState)[number];

export interface ShellRun {
  id: string;
  key: string;
  command: string;
  by?: "agent";
  message?: string;
  startedAt: number;
  state: ShellState;
  isAsking?: boolean;
  printed?: string;
  exit?: number;
  ms?: number;
}
