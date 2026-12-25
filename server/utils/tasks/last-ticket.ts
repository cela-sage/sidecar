import z from "zod";
import { Documents } from "../../db/documents.ts";
import { Moves } from "../conversation/list/move.ts";

const KIND = "last-ticket";
const Held = z.object({ ticket: z.string().optional() });

const heldFor = (given: string): { key: string; ticket?: string } | undefined => {
  const key = Moves.latest(given);
  const hit = Documents.all(KIND, Held).find((one) => Moves.latest(one.key) === key);
  return hit && { key: hit.key, ...hit.value };
};

/** Notes which ticket a builder's conversation is about, where its task names one. */
const keep = (given: string, ticket?: string): void => {
  const held = heldFor(given);
  if (held) Documents.drop(KIND, held.key);
  Documents.put({ kind: KIND, key: Moves.latest(given), value: ticket ? { ticket } : {} });
};

const isOther = (given: string, ticket?: string): boolean => {
  const held = heldFor(given);
  return !!held && !!ticket && held.ticket !== ticket;
};

export const LastTicket = { isOther, keep };
