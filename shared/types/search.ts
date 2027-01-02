import type { Place } from "./place.ts";

export interface SearchSegment {
  text: string;
  hit?: true;
}

export interface AgentResult {
  kind: "agent";
  key: string;
  name: string;
  line: SearchSegment[];
  knows?: AgentKnows;
}

export interface AgentKnows {
  posts: number;
  slug: string;
}

export interface ChannelResult {
  kind: "channel";
  slug: string;
  title: string;
  byMeaning: boolean;
}

export interface DecisionResult {
  kind: "decision";
  id: string;
  place: Extract<Place, { kind: "channel" | "conversation" }>;
  who: string;
  at: string;
  question: SearchSegment[];
  line: SearchSegment[];
  byMeaning: boolean;
}

interface Said {
  id: string;
  by: string;
  who: string;
  at: string;
  line: SearchSegment[];
  byMeaning: boolean;
}

export interface ThreadResult extends Said {
  kind: "thread";
  slug: string;
  post: string;
  root: string;
  inReply: boolean;
  replies: number;
}

export interface DmResult extends Said {
  kind: "dm";
  slugs: string[];
  to: string;
  whom: string;
}

export interface SearchGroup<T> {
  total: number;
  rows: T[];
}

export type SearchState =
  | { phase: "model"; loaded: number; total: number }
  | { phase: "reading"; done: number; total: number }
  | { phase: "catching-up" }
  | { phase: "failed" }
  | { phase: "ready" };

export const SearchMode = ["both", "words", "meaning"] as const;
export type SearchMode = (typeof SearchMode)[number];

export interface SearchAsk {
  q: string;
  mode?: SearchMode;
}

export interface SearchAnswer {
  agents: SearchGroup<AgentResult>;
  channels: SearchGroup<ChannelResult>;
  decisions: SearchGroup<DecisionResult>;
  closest: DecisionResult[];
  threads: SearchGroup<ThreadResult | DmResult>;
  state: SearchState;
  ms: number;
}
