export const ShellState = ["waiting", "running", "landing", "landed", "missed", "restarted"] as const;
export type ShellState = (typeof ShellState)[number];

export interface ShellRun {
  id: string;
  key: string;
  command: string;
  folder: string;
  startedAt: number;
  state: ShellState;
  tab?: string;
  ranAt?: number;
  isFrozen?: boolean;
  exit?: number;
  ms?: number;
}

export interface ShellLanding {
  id: string;
  input: string;
  ms: number;
  startedAt: number;
  output: string;
  isStopped: boolean;
}
