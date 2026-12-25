import { Env } from "../../../../lib/env.ts";
import type { Delivery } from "../../../../shared/types/conversation/status.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { OwnPage } from "../../artifact/own-page.ts";
import { HelperWork } from "../../helper/work.ts";
import { ChatAsked } from "../../notice/asked.ts";
import { Seating } from "../../team/seating.ts";
import { TicketMentions } from "../../ticket/mentions.ts";
import { TaskCaller } from "../../workstream/caller.ts";
import { TaskNotes } from "../../workstream/notes.ts";
import { Reactions, type ReactionsOwed } from "../turn/reactions.ts";
import { deliver } from "./inbox.ts";
import { DELIVERY_WHY } from "./why.ts";

export interface UserSaid {
  key: string;
  text: string;
  slug?: string;
}

interface Going extends UserSaid {
  owed: ReactionsOwed;
}

const going = new Map<string, NodeJS.Timeout>();

const hand = async ({ key, owed: { notes, to }, text, slug }: Going): Promise<Delivery> => {
  const said = { text: QuoteReactions.ahead(text, notes), ...filled({ slug }) };
  const sent = await deliver({ key, ...said, fromPlugin: OwnPage.ORIGIN });
  if (!sent.delivered) return sent;
  if (notes.length) Reactions.heard(key, to);
  ChatAsked.put(key);
  const from = TaskCaller.titleByKey(key);
  const seat = Seating.of(key);
  if (from) TaskNotes.heard({ caller: { who: "YOU", from, ...filled({ seat }) }, kind: "message", ...said });
  return sent;
};

/** What the user writes an agent in Sidecar, with every reaction of theirs it has not read. */
const send = async (said: UserSaid): Promise<Delivery> => {
  const { key, text } = said;
  const owed = Reactions.take(key);
  const sent = await hand({ ...said, owed });
  if (!sent.delivered) {
    Reactions.dropped(key, owed);
    return sent;
  }
  HelperWork.heardDirect(key, text);
  TicketMentions.record({ text, caller: { who: "YOU" }, where: { kind: "conversation", key } });
  return sent;
};

const sendReactions = async (key: string): Promise<void> => {
  const owed = Reactions.take(key);
  if (!owed.notes.length) return;
  const sent = await hand({ key, owed, text: "" });
  if (!sent.delivered) Reactions.dropped(key, { ...owed, why: DELIVERY_WHY[sent.reason] });
};

/** The user's reaction reaches its agent by itself, unless a message takes it along or they take it back first. */
const reacted = (key: string): void => {
  clearTimeout(going.get(key));
  const later = setTimeout(() => {
    going.delete(key);
    sendReactions(key).catch((error: unknown) => console.error(`[reaction] ${key} did not hear of it`, error));
  }, Env.message.reactionMs);
  going.set(key, later.unref());
};

export const UserWords = { reacted, send };
