import { maxBy } from "es-toolkit";
import type { Answer } from "../../../shared/types/question.ts";
import type { PressSpot } from "../../../shared/types/press.ts";
import { MessagePieces } from "../../../shared/utils/conversation/message/pieces.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { PressCards } from "../../../shared/utils/press/index.ts";
import { Issues } from "../issue/raise.ts";
import { PressClose } from "../press/close.ts";
import { Replies } from "../press/source.ts";

/** A question on a card of a chat, with the words of its message around it. A guarded one is answered in Sidecar alone. */
export interface AskedInChat extends Omit<PressSpot, "conversation"> {
  isGuarded: boolean;
  options: Answer[];
  question?: string;
  words: string;
}

export interface AskedSince {
  key: string;
  since: number;
}

/** What a message says in words, without what it draws or asks on a card. */
const wordsOf = (text: string): string => {
  const words = MessagePieces.of(text).filter(({ kind }) => kind === "words");
  const paragraphs = words.flatMap((one) => one.text.split(/\n{2,}/));
  return paragraphs.map(Plain.of).filter(Boolean).join("\n");
};

/** The newest question of a chat that still waits, asked since then. */
const newest = async ({ key, since }: AskedSince): Promise<AskedInChat | undefined> => {
  const open = (await PressClose.open(key)).filter(({ at }) => Date.parse(at) >= since);
  const last = maxBy(open, ({ at }) => Date.parse(at));
  const reply = last && (await Replies.of(last.spot).catch(() => undefined));
  if (!last || !reply) return undefined;
  const node = PressCards.cardsOf(reply.nodes)[last.spot.card];
  const card = node && PressCards.cardOf(node);
  if (card?.kind !== "question") return undefined;
  const { options, question } = card;
  const { card: nth, turn } = last.spot;
  const isGuarded = Issues.isGuarded(last.id);
  return { card: nth, isGuarded, options, turn, words: wordsOf(reply.text), ...filled({ question }) };
};

export const AskedInChats = { newest, wordsOf };
