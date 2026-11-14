import type { Ask, AskHow } from "./asks.ts";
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

export interface NoticeEntry extends NoticeLine {
  ask: Ask;
}

export interface NoticeEarlier extends NoticeLine {
  id: string;
  at: string;
  how: AskHow;
}

export interface NoticeFeed {
  asks: Ask[];
  earlier: Ask[];
  hidden: string[];
}
