import { difference, partition } from "es-toolkit";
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

export const PressClose = { close, isOpen, open, unknown, withdraw };
