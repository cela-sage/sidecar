import z from "zod";
import { Documents } from "../../db/documents.ts";
import { Moves } from "../conversation/list/move.ts";

const KIND = "last-ticket";
const Held = z.object({ ticket: z.string().optional() });

/** Notes which ticket a builder's conversation is about, where its task names one. */
const keep = (given: string, ticket?: string): void => {
  const held = Moves.keptFor({ key: given, kind: KIND, schema: Held });
  if (held) Documents.drop(KIND, held.key);
  Documents.put({ kind: KIND, key: Moves.latest(given), value: ticket ? { ticket } : {} });
};

const isOther = (given: string, ticket?: string): boolean => {
  const held = Moves.keptFor({ key: given, kind: KIND, schema: Held });
  return !!held && !!ticket && held.value.ticket !== ticket;
};

export const LastTicket = { isOther, keep };
