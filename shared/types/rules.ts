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
