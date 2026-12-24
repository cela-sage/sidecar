export const Reactor = ["you", "agent"] as const;
export type Reactor = (typeof Reactor)[number];

/** The words a reaction sits on, as its agent reads them quoted with the next message. */
export interface ReactionQuote {
  quote: string;
  source: string;
}

export interface ChatReaction {
  about?: ReactionQuote;
  at: number;
  by: Reactor;
  emoji: string;
  /** Its agent has read it. */
  isHeard?: true;
}

/** Each bubble's reactions, by the bubble's `ChatSpot`. */
export type ChatReactions = Record<string, ChatReaction[]>;

export interface ChatReacting {
  about?: ReactionQuote;
  emoji: string;
  remove?: boolean;
  spot: string;
}

export interface CliChatReacted {
  changed: boolean;
  text: string;
}
