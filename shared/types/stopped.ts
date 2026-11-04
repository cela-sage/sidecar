export const StoppedCause = ["connection", "limit", "login", "credit", "filter", "toolong", "model", "other"] as const;
export type StoppedCause = (typeof StoppedCause)[number];

export interface Fault {
  cause: StoppedCause;
  words: string;
}

export interface StoppedRow {
  key: string;
  at: number;
  words: string;
}

export const NotSent = ["working", "offline", "moved", "failed"] as const;
export type NotSent = (typeof NotSent)[number];

export interface StoppedResult {
  key: string;
  isSent: boolean;
  why?: NotSent;
}
