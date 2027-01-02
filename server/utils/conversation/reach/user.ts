import type { Delivery } from "../../../../shared/types/conversation/status.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { OwnPage } from "../../artifact/own-page.ts";
import { HelperWork } from "../../helper/work.ts";
import { Examples } from "../../example/index.ts";
import { ChatAsked } from "../../notice/asked.ts";
import { Owner } from "../../owner.ts";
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

interface UserRan extends Pick<UserSaid, "key" | "text"> {
  beside: string;
}

interface Going extends UserSaid {
  owed: ReactionsOwed;
  beside?: string;
}

const hand = async ({ key, owed: { notes, to }, text, slug, beside }: Going): Promise<Delivery> => {
  const said = { text: QuoteReactions.ahead(text, notes), ...filled({ slug }) };
  const sent = await deliver({ key, ...said, ...filled({ beside }), fromPlugin: OwnPage.ORIGIN });
  if (!sent.delivered) return sent;
  if (notes.length) Reactions.heard(key, to);
  ChatAsked.put(key);
  Owner.release(key);
  const from = TaskCaller.titleByKey(key);
  const seat = Seating.of(key);
  if (from) TaskNotes.heard({ caller: { who: "YOU", from, ...filled({ seat }) }, kind: "message", ...said });
  return sent;
};

const send = async (said: UserSaid): Promise<Delivery> => {
  const { key, text } = said;
  const beside = await Examples.beside({ key, text });
  const owed = Reactions.take(key);
  const sent = await hand({ ...said, owed, ...filled({ beside }) });
  if (!sent.delivered) {
    Reactions.dropped(key, owed);
    return sent;
  }
  HelperWork.heardDirect(key, text);
  TicketMentions.record({ text, caller: { who: "YOU" }, where: { kind: "conversation", key } });
  return sent;
};

/** A command is the user's to run, and what it printed goes beside it, since nobody typed that. */
const ran = async ({ key, text, beside }: UserRan): Promise<Delivery> => {
  const sent = await deliver({ key, text, beside, fromPlugin: OwnPage.ORIGIN });
  if (sent.delivered) ChatAsked.put(key);
  return sent;
};

const sendReactions = async (key: string): Promise<void> => {
  const owed = Reactions.take(key);
  if (!owed.notes.length) return;
  const sent = await hand({ key, owed, text: "" });
  if (!sent.delivered) Reactions.dropped(key, { ...owed, why: DELIVERY_WHY[sent.reason] });
};

const reacted = (key: string): void => Reactions.settled(key, () => sendReactions(key));

export const UserWords = { ran, reacted, send };
