export const BlockedState = ["blocked", "approved", "retrying", "refused"] as const;
export type BlockedState = (typeof BlockedState)[number];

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
