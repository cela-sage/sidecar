import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import {
  Reactor,
  type ChatReacting,
  type ChatReactions,
  type CliChatReacted,
} from "../../../../shared/types/reaction.ts";
import { ChatSpot } from "../../../../shared/utils/conversation/index.ts";
import { Emoji } from "../../../../shared/utils/emoji.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { Documents } from "../../../db/documents.ts";
import * as Events from "../../../db/events.ts";
import type { ConversationTurn } from "./chat.ts";
import { pageOf } from "./page.ts";

export interface ReactionWrite extends ChatReacting {
  by: Reactor;
  key: string;
}

export type ReactionAnswer = Omit<ChatReacting, "about" | "spot"> & { key: string };

const KIND = "chat-reactions";

const Kept = z.record(
  z.string(),
  z.array(
    z.object({
      about: z.object({ quote: z.string(), source: z.string() }).optional(),
      at: z.number(),
      by: z.enum(Reactor),
      emoji: z.string(),
      isHeard: z.literal(true).optional(),
    }),
  ),
) satisfies z.ZodType<ChatReactions>;

const all = (key: string): ChatReactions => Documents.get({ kind: KIND, key, schema: Kept }) ?? {};

const emojiOf = (asked: string): string => {
  const emoji = Emoji.parse(asked);
  if (!emoji) throw new Refusal(`${asked} is not an emoji, so give the character or a shortcode like :eyes:`, 2);
  return emoji;
};

const save = (key: string, value: ChatReactions): void => {
  Documents.put({ kind: KIND, key, value });
  Events.publish({ topic: "reaction.changed", key, data: { key } });
};

const write = ({ about, by, emoji: asked, key, remove = false, spot }: ReactionWrite): boolean => {
  const emoji = emojiOf(asked);
  const kept = all(key);
  const before = kept[spot] ?? [];
  const others = before.filter((one) => one.by !== by || one.emoji !== emoji);
  if (remove === (others.length === before.length)) return false;
  const now = remove ? others : [...before, { ...(about ? { about } : {}), at: Date.now(), by, emoji }];
  const rest = Object.fromEntries(Object.entries(kept).filter(([other]) => other !== spot));
  save(key, now.length ? { ...rest, [spot]: now } : rest);
  return true;
};

/** The agent has read the user's reactions up to this moment, with the message that carried them. */
const heard = (key: string, to: number): void => {
  const kept = Object.entries(all(key)).map(([spot, list]) => [
    spot,
    list.map((one) => (one.by === "you" && one.at <= to ? { ...one, isHeard: true as const } : one)),
  ]);
  if (kept.length) save(key, Object.fromEntries(kept));
};

const isShown = (turn: ConversationTurn): boolean =>
  turn.role === "user" && turn.via !== "channel" && !turn.queued && !!QuoteReactions.without(turn.text).trim();

/** An agent's reaction, on the newest message the user wrote it. */
const answer = ({ key, ...asked }: ReactionAnswer): CliChatReacted => {
  const turn = pageOf({ key }).turns.findLast(isShown);
  if (!turn) throw new Refusal("nobody has written you here yet, so there is no message to react to", 2);
  const changed = write({ ...asked, by: "agent", key, spot: ChatSpot.of(turn) });
  return { changed, text: QuoteReactions.lineOf(turn.text) };
};

const forget = (key: string): void => {
  Documents.drop(KIND, key);
};

export const Reactions = { all, answer, forget, heard, write };
