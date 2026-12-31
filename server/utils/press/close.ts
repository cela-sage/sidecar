import { difference, partition } from "es-toolkit";
import type { PressLink } from "../../../shared/types/press.ts";
import { PressSays } from "../../../shared/utils/press/index.ts";
import { shorten } from "../../../shared/utils/text.ts";
import { Moves } from "../conversation/list/move.ts";
import { PressSettle } from "./settle.ts";
import { PressStore } from "./store.ts";
import { PressVersions, type PressAsked } from "./versions.ts";

export interface PressClosing {
  conversation: string;
  id: string;
  line: string;
}

export interface PressWithdrawing {
  conversation: string;
  ids: string[];
}

export interface PressWithdrawn {
  gone: string[];
  settled: string[];
}

const OVER = "No longer needed";
const ASKS_CHARS = 80;

const isStanding = ({ spot }: Pick<PressAsked, "spot">): boolean => PressSettle.isOpen(PressStore.of(spot), "card");

const newest = (conversation: string): Promise<PressAsked[]> => PressVersions.newest(Moves.latest(conversation));

const isOpen = async ({ conversation, id }: Omit<PressClosing, "line">): Promise<boolean | undefined> => {
  const card = (await newest(conversation)).find((one) => one.id === id);
  return card && isStanding(card);
};

/** The cards of a conversation that still wait on a press. */
const open = async (conversation: string): Promise<PressAsked[]> => (await newest(conversation)).filter(isStanding);

const closeAt = ({ spot }: PressAsked, line: string): void => {
  PressStore.write({ ...spot, slot: "card", outcome: { state: "done", at: new Date().toISOString(), line } });
};

/** The questions one answer settles together, whichever of them named the others. */
const linkedTo = (cards: PressAsked[], id: string): PressAsked[] => {
  let group = new Set([id]);
  let size = 0;
  while (size < group.size) {
    size = group.size;
    const named = cards.map((one) => [one.id, ...one.link]).filter((ids) => ids.some((of) => group.has(of)));
    group = new Set([...group, ...named.flat()]);
  }
  return cards.filter((one) => one.id !== id && group.has(one.id));
};

const linked = async ({ conversation, id }: Omit<PressClosing, "line">): Promise<PressAsked[]> =>
  linkedTo(await newest(conversation), id).filter(isStanding);

const wordsOf = ({ asks, id }: PressAsked): string => shorten(asks ?? id, ASKS_CHARS);

const linkOf = (one: PressAsked): PressLink => ({ asks: wordsOf(one), card: PressStore.keyOf(one.spot) });

const links = async (conversation: string): Promise<Record<string, PressLink[]>> => {
  const cards = await newest(conversation);
  const standing = cards.filter(isStanding);
  const pairs = standing.map((one) => {
    const others = linkedTo(cards, one.id).filter((other) => standing.includes(other));
    return { card: PressStore.keyOf(one.spot), others: others.map(linkOf) };
  });
  return Object.fromEntries(pairs.flatMap(({ card, others }) => (others.length ? [[card, others]] : [])));
};

const close = async ({ conversation, id, line }: PressClosing): Promise<void> => {
  const card = (await open(conversation)).find((one) => one.id === id);
  if (card) closeAt(card, line);
};

const unknown = async ({ conversation, ids }: PressWithdrawing): Promise<string[]> =>
  ids.length
    ? difference(
        ids,
        (await newest(conversation)).map(({ id }) => id),
      )
    : [];

/** Takes back what an agent asked, and tells apart what waited on nothing anymore. */
const withdraw = async ({ conversation, ids }: PressWithdrawing): Promise<PressWithdrawn> => {
  if (!ids.length) return { gone: [], settled: [] };
  const cards = (await open(conversation)).filter(({ id }) => ids.includes(id));
  for (const card of cards) closeAt(card, OVER);
  const [gone, settled] = partition(ids, (id) => cards.some((one) => one.id === id));
  return { gone, settled };
};

/** What one answer settled goes too, with the question that got it, so nobody wonders where it went. */
const closeFor = (about: string, cards: PressAsked[]): void => {
  for (const card of cards) closeAt(card, PressSays.instead(shorten(about, ASKS_CHARS)));
};

export const PressClose = { close, closeFor, isOpen, linked, links, open, unknown, withdraw, wordsOf };
