export const BlockedState = ["blocked", "approved", "retrying", "refused", "letgo"] as const;
export type BlockedState = (typeof BlockedState)[number];

export const isApproving = (state: BlockedState): boolean => state === "approved" || state === "retrying";

export interface BlockedRow {
  id: string;
  key: string;
  tool?: string;
  what: string;
  command: string;
  reason: string;
  at: number;
  state: BlockedState;
  isGone?: boolean;
}
