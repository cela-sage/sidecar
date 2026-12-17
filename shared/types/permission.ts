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

export type RuleList = "allow" | "ask" | "deny";

export type SavePlace = "user" | "project" | "local";

export type RulePlace = SavePlace | "managed";

export interface PermissionRule {
  list: RuleList;
  place: RulePlace;
  rule: string;
}

export interface RuleVerdict {
  decision: RuleList;
  rule?: string;
  place?: RulePlace;
}

export type RuleCheck = ({ answered: true } & RuleVerdict) | { answered: false };
