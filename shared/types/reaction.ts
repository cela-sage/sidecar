import z from "zod";

export const Reactor = ["you", "agent"] as const;
export type Reactor = (typeof Reactor)[number];

/** The words a reaction sits on, as its agent reads them quoted above it. */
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
  /** Why it did not reach its agent, as the end of a sentence. The next message carries it. */
  missed?: string;
}

/** Each bubble's reactions, by the bubble's `ChatSpot`. */
export type ChatReactions = Record<string, ChatReaction[]>;

export const ChatReacting = z.object({
  about: z.object({ quote: z.string().min(1), source: z.string().min(1) }).optional(),
  emoji: z.string().min(1),
  remove: z.boolean().optional(),
  spot: z.string().min(1),
});
export type ChatReacting = z.infer<typeof ChatReacting>;
