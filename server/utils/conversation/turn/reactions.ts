import { maxBy, omit } from "es-toolkit";
import z from "zod";
import { Env } from "../../../../lib/env.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import {
  Reactor,
  type ChatReacting,
  type ChatReaction,
  type ChatReactions,
} from "../../../../shared/types/reaction.ts";
import { ChatSpot } from "../../../../shared/utils/conversation/index.ts";
import { Emoji } from "../../../../shared/utils/emoji.ts";
import { QuoteReactions, type QuoteNote } from "../../../../shared/utils/quote/index.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Documents } from "../../../db/documents.ts";
import * as Events from "../../../db/events.ts";
import type { ConversationTurn } from "./chat.ts";
import { pageOf } from "./page.ts";

export interface ReactionWrite extends ChatReacting {
  by: Reactor;
  key: string;
}

export interface ReactionAnswer {
  emoji: string;
  key: string;
}

export interface ReactionsDropped {
  to: number;
  why?: string;
}

/** What an agent has not read yet, as the notes that tell it, up to the newest one. */
export interface ReactionsOwed {
  notes: QuoteNote[];
  to: number;
}

const KIND = "chat-reactions";

const carried = new Map<string, number>();
const read = new Map<string, Set<string>>();
const going = new Map<string, NodeJS.Timeout>();

const Kept = z.record(
  z.string(),
  z.array(
    z.object({
      about: z.object({ quote: z.string(), source: z.string() }).optional(),
      at: z.number(),
      by: z.enum(Reactor),
      emoji: z.string(),
      isHeard: z.literal(true).optional(),
      missed: z.string().optional(),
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

const nameOf = (spot: string, emoji: string): string => `${spot} ${emoji}`;

/** Puts a reaction on or takes it back. One its agent read before is no news when it is given again. */
const write = ({ about, by, emoji: asked, key, remove = false, spot }: ReactionWrite): boolean => {
  const emoji = emojiOf(asked);
  const kept = all(key);
  const before = kept[spot] ?? [];
  const others = before.filter((one) => one.by !== by || one.emoji !== emoji);
  if (remove === (others.length === before.length)) return false;
  const isHeard = by === "you" && read.get(key)?.has(nameOf(spot, emoji)) ? (true as const) : undefined;
  const now = remove ? others : [...before, { ...filled({ about, isHeard }), at: Date.now(), by, emoji }];
  const rest = omit(kept, [spot]);
  save(key, now.length ? { ...rest, [spot]: now } : rest);
  return true;
};

/** Hands out what an agent has not read, once, so two messages on their way never carry the same reaction. */
const take = (key: string): ReactionsOwed => {
  const since = carried.get(key) ?? 0;
  const owed = Object.values(all(key))
    .map((list) => list.filter((one) => one.by === "you" && !one.isHeard && one.at > since))
    .filter((list) => list.length);
  const to = Math.max(since, ...owed.flat().map(({ at }) => at));
  carried.set(key, to);
  const notes = owed.flatMap((list): QuoteNote[] => {
    const about = list.at(-1)?.about;
    return about ? [{ ...about, note: list.map(({ emoji }) => emoji).join(" ") }] : [];
  });
  return { notes, to };
};

interface ReactionsChange {
  next: (one: ChatReaction) => ChatReaction;
  to: number;
}

const change = (key: string, { next, to }: ReactionsChange): void => {
  const kept = Object.entries(all(key)).map(([spot, list]) => [
    spot,
    list.map((one) => (one.by === "you" && !one.isHeard && one.at <= to ? next(one) : one)),
  ]);
  if (kept.length) save(key, Object.fromEntries(kept));
};

/** The agent has read the user's reactions up to this moment. */
const heard = (key: string, to: number): void => {
  change(key, { next: (one) => ({ ...omit(one, ["missed"]), isHeard: true }), to });
  const names = Object.entries(all(key)).flatMap(([spot, list]) =>
    list.flatMap(({ emoji, isHeard }) => (isHeard ? [nameOf(spot, emoji)] : [])),
  );
  read.set(key, new Set([...(read.get(key) ?? []), ...names]));
};

/** What carried them never landed, so the next message does, and `why` says so on each where nothing else tells it. */
const dropped = (key: string, { to, why }: ReactionsDropped): void => {
  carried.delete(key);
  if (why) change(key, { next: (one) => ({ ...one, missed: why }), to });
};

/** Sends what the user reacted with by itself, once they leave it alone for a moment, so several go as one. */
const settled = (key: string, send: () => Promise<void>): void => {
  clearTimeout(going.get(key));
  const later = setTimeout(() => {
    going.delete(key);
    send().catch((error: unknown) => console.error(`[reaction] ${key} did not hear of it`, error));
  }, Env.message.reactionMs);
  going.set(key, later.unref());
};

const isOwn = ({ queued, role, via }: ConversationTurn): boolean => role === "user" && via !== "channel" && !queued;

const newestRead = (key: string): string | undefined => {
  const heardOnes = Object.entries(all(key)).flatMap(([spot, list]) =>
    list.flatMap(({ at, by, isHeard }) => (by === "you" && isHeard ? [{ at, spot }] : [])),
  );
  return maxBy(heardOnes, ({ at }) => at)?.spot;
};

/** An agent's reaction, on the newest message the user wrote it, or beside theirs where that is a reaction. */
const answer = ({ emoji, key }: ReactionAnswer): void => {
  const own = pageOf({ key }).turns.filter(isOwn);
  const last = own.at(-1);
  const shown = own.findLast(({ text }) => !!QuoteReactions.without(text).trim());
  const beside = last && QuoteReactions.isAlone(last.text) ? newestRead(key) : undefined;
  const spot = beside ?? (shown && ChatSpot.of(shown));
  if (!spot) throw new Refusal("nobody has written you here yet, so there is no message to react to", 2);
  write({ by: "agent", emoji, key, spot });
};

const forget = (key: string): void => {
  Documents.drop(KIND, key);
  carried.delete(key);
  read.delete(key);
};

export const Reactions = { all, answer, dropped, forget, heard, settled, take, write };
