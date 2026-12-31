import { Refusal } from "../../../lib/refusal.ts";
import type { PressRequest, PressRecord, PressSpot } from "../../../shared/types/press.ts";
import { PressCards, PressGates, type PressCard } from "../../../shared/utils/press/index.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { sessionOf } from "../conversation/list/index.ts";
import type { Caller } from "../workstream/caller.ts";
import { PressAnswers } from "./answer.ts";
import { PressOthers } from "./other/ask.ts";
import { PressPlaces } from "./places.ts";
import { PressRoutes } from "./route.ts";
import type { PressContext } from "./settle.ts";
import { Replies } from "./source.ts";
import { PressStore } from "./store.ts";
import { PressTickets } from "./ticket.ts";
import { PressVersions } from "./versions.ts";
import { PressWork } from "./work.ts";

type Kind = PressCard["kind"];
type ContextOf<K extends Kind> = PressContext<Extract<PressCard, { kind: K }>>;
type Handlers = { [K in Kind]: (context: ContextOf<K>) => Promise<PressRecord> };

const HANDLERS: Handlers = {
  ask: PressAnswers.ask,
  buttons: PressWork.press,
  question: PressAnswers.question,
  "route-ask": PressRoutes.route,
  "ticket-action": PressTickets.act,
};

const running = new Set<string>();

const nameOf = ({ key, from }: Caller): string => {
  const session = key ? sessionOf(key) : undefined;
  return session ? Seated.nameOf(session) : (from ?? key ?? "An agent");
};

const handle = <K extends Kind>(context: ContextOf<K>): Promise<PressRecord> => {
  const handler: Handlers[K] = HANDLERS[context.card.kind];
  return handler(context);
};

const contextOf = async (ask: PressRequest): Promise<PressContext<PressCard>> => {
  const { conversation, turn, channel, card: at, name: asked } = ask;
  const reply = await Replies.of({ conversation, turn, ...filled({ channel }) });
  const { author } = reply;
  const node = PressCards.cardsOf(reply.nodes)[at];
  if (node?.[0] !== asked)
    throw new Refusal("the reply no longer holds that card where it was drawn, so nothing was done", 2);
  const versions = await PressVersions.of(conversation);
  if (versions[PressStore.keyOf({ turn, card: at })]?.replaced)
    throw new Refusal("a later card with the same id replaced this one, so nothing was done", 2);
  const card = PressCards.cardOf(node);
  if (!card) throw new Refusal("that card does not parse in the reply, so nothing was done", 2);
  const name = nameOf(author);
  const teams = PressPlaces.teams();
  if (!PressGates.mayWrite({ card, author: author.seat, placeOf: PressPlaces.placeOf, teams }))
    throw new Refusal(`${name}'s seat may not write this card, so it does nothing`, 2);
  const id = PressCards.idOf(node);
  return { card, ask, author, name, reply, spot: { conversation, turn, card: at }, ...filled({ id }) };
};

const press = async (ask: PressRequest): Promise<PressRecord> => {
  const id = `${ask.conversation}:${ask.turn}:${ask.card}`;
  if (running.has(id)) throw new Refusal("this card is acting on a press already", 2);
  running.add(id);
  try {
    return await handle(await contextOf(ask));
  } finally {
    running.delete(id);
  }
};

const askHelper = async (spot: PressSpot): Promise<PressRecord> => {
  const { card, ...context } = await contextOf({ ...spot, act: "go", name: "question" });
  if (card.kind !== "question") throw new Refusal("only a question can go to Sprout", 2);
  return PressOthers.ask({ ...context, card });
};

export const Presses = { askHelper, press };
