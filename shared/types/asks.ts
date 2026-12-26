import type { ClaudePending } from "./claude.ts";
import type { DeskAsk } from "./desk.ts";
import type { NoticeFinished, NoticeRaise } from "./notice.ts";
import type { Who } from "./workstream/state.ts";

export const AskType = [
  "mention",
  "escalation",
  "hire",
  "question",
  "permission",
  "prompt",
  "block",
  "finished",
  "stopped",
  "login",
  "setup",
  "update",
  "dismiss",
  "soul",
] as const;
export type AskType = (typeof AskType)[number];

export const AskState = ["open", "answered", "dropped", "void"] as const;
export type AskState = (typeof AskState)[number];

export type AskHow = "answered" | "decided" | "archived" | "done" | "read" | "approved" | "no";

export interface AskOutcome {
  how: AskHow;
  at: string;
  by?: string;
  text?: string;
}

export interface AskOption {
  label: string;
  touch?: true;
}

export type DismissKind = "team" | "domain" | "agent" | "project";

export interface DismissTeam {
  key: string;
  name: string;
}

export interface DismissRow {
  key: string;
  name: string;
  sub: string;
  isPlace: boolean;
  goes: string[];
  /** The teams that go with a domain. */
  teams?: DismissTeam[];
  gone?: string;
  isDone?: true;
}

export interface DismissAsker {
  who: Who;
  key?: string;
  title?: string;
}

export interface DismissDetail {
  target: DismissKind;
  asker: DismissAsker;
  project?: string;
  reason: string;
  rows: DismissRow[];
  removed: string[];
  line?: string;
  isFailed?: true;
}

export interface SoulChange {
  key: string;
  name: string;
  was?: string;
  now: string;
}

export interface SessionAsk {
  key: string;
}

export interface QuestionRef extends SessionAsk {
  ref: string;
}

export interface PromptAsk extends SessionAsk {
  needs?: string;
}

export interface BlockAsk extends SessionAsk {
  id: string;
}

export interface LoginAsk extends SessionAsk {
  since: number;
}

/** Since when there has been no Claude Code on this Mac. */
export interface SetupAsk {
  since: number;
}

export interface AskDetails {
  mention: NoticeRaise;
  escalation: DeskAsk;
  hire: DeskAsk;
  question: QuestionRef;
  permission: QuestionRef;
  prompt: PromptAsk;
  block: BlockAsk;
  finished: NoticeFinished;
  stopped: SessionAsk;
  login: LoginAsk;
  setup: SetupAsk;
  update: ClaudePending;
  dismiss: DismissDetail;
  soul: SoulChange;
}

export interface AskOf<K extends AskType> {
  id: string;
  kind: K;
  from?: string;
  slug?: string;
  source: string;
  what: string;
  detail: AskDetails[K];
  options?: AskOption[];
  state: AskState;
  at: string;
  outcome?: AskOutcome;
}

export type Ask = { [K in AskType]: AskOf<K> }[AskType];

export type AskSeedOf<K extends AskType> = Omit<AskOf<K>, "state" | "outcome">;
export type AskSeed = { [K in AskType]: AskSeedOf<K> }[AskType];

export interface AskReply {
  pick?: string;
  text?: string;
  answers?: Record<string, string>;
}

export interface AskSettled {
  seed: AskSeed;
  outcome: AskOutcome;
}
