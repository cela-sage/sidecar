import type { Answer } from "./question.ts";

export const PressAct = ["go", "no"] as const;
export type PressAct = (typeof PressAct)[number];

export const PressState = ["running", "done", "declined", "failed", "returned"] as const;
export type PressState = (typeof PressState)[number];

export interface PressRequest {
  conversation: string;
  turn: string;
  channel?: string;
  card: number;
  name: string;
  row?: number;
  isAll?: boolean;
  act: PressAct;
  pick?: string;
  text?: string;
  to?: string;
  places?: Record<string, string>;
  values?: Record<string, string>;
}

export interface PressOutcome {
  state: PressState;
  at: string;
  line: string;
  said?: string;
  channel?: string;
  post?: string;
  ticket?: string;
  run?: string;
  values?: Record<string, string>;
  did?: number;
}

/** What somebody who never saw the asker's pick brought once the user asked for them. */
export type PressOther =
  | { state: "looking"; at: string }
  | { state: "failed"; at: string; line: string }
  | { state: "done"; about: string; at: string; cameAt: string; ideas: Answer[]; line: string };

export interface PressSpot {
  conversation: string;
  turn: string;
  card: number;
}

export interface PressRecord {
  card?: PressOutcome;
  other?: PressOther;
  rows: Record<string, PressOutcome>;
}

export type PressRecords = Record<string, PressRecord>;

export interface PressVersion {
  replaced?: string;
  earlier?: string;
}

export interface PressLink {
  asks: string;
  card: string;
}

/** `links` holds, for a card, the open questions that its answer closes. */
export interface PressBook {
  links: Record<string, PressLink[]>;
  records: PressRecords;
  versions: Record<string, PressVersion>;
}
