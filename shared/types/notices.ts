import type { ClaudePending } from "./claude.ts";
import type { DeskAsk } from "./desk.ts";
import type { ChannelRaised } from "./events.ts";

export interface NoticeRaise extends ChannelRaised {
  at: string;
  finished?: true;
}

export interface NoticeFinished {
  slug: string;
  title: string;
  from?: string;
  at: string;
}

export interface NoticeLine {
  who: string;
  where: string;
  what: string;
}

export type NoticeHow = "answered" | "decided" | "archived" | "done";

export interface NoticeEarlier extends NoticeLine {
  id: string;
  at: string;
  how: NoticeHow;
}

export interface NoticeFeed {
  raises: NoticeRaise[];
  asks: DeskAsk[];
  finished: NoticeFinished[];
  updates: ClaudePending[];
  done: string[];
  read: string[];
  hidden: string[];
  earlier: NoticeEarlier[];
}

export interface NoticeDoneItem extends NoticeLine {
  id: string;
  slug?: string;
}

export type NoticeTarget =
  | { kind: "raise"; raise: NoticeRaise }
  | { kind: "document"; slug: string }
  | { kind: "conversation"; key: string }
  | { kind: "claude" };

export type NoticeKind = "raise" | "escalation" | "hire" | "finished" | "prompt" | "update";

export interface NoticeRow extends NoticeDoneItem {
  kind: NoticeKind;
  at: string;
  target: NoticeTarget;
}
