import z from "zod";
import { Documents } from "../../../db/documents.ts";
import { Moves } from "../list/move.ts";
import type { ConversationTurn } from "../turn/chat.ts";

const KIND = "own-reload";
const COMMAND = "/reload-plugins";
const DONE = "Reloaded: ";
const KEPT_MAX = 20;
// The receipt of a reload lands just after the mod it loads has said it is there.
const RECEIPT_MS = 15_000;

const Asked = z.array(z.object({ from: z.number(), until: z.number().optional() }));
type Asked = z.infer<typeof Asked>;

const askedOf = (key: string): Asked => Documents.get({ kind: KIND, key, schema: Asked }) ?? [];

const save = (key: string, asked: Asked): void => Documents.put({ kind: KIND, key, value: asked.slice(-KEPT_MAX) });

const ask = (key: string, from: number): void => save(key, [...askedOf(key), { from }]);

const end = (key: string, at: number): void => {
  for (const one of Moves.before(key)) {
    const asked = askedOf(one);
    if (asked.some(({ until }) => !until))
      save(
        one,
        asked.map(({ from, until = at }) => ({ from, until })),
      );
  }
};

const isReload = ({ kind, text }: ConversationTurn): boolean =>
  (kind === "command" && text === COMMAND) || (kind === "printed" && text.startsWith(DONE));

const without = (key: string, turns: ConversationTurn[]): ConversationTurn[] => {
  if (!turns.some(isReload)) return turns;
  const asked = Moves.before(key).flatMap(askedOf);
  const isOwn = ({ at }: ConversationTurn): boolean =>
    asked.some(({ from, until }) => at >= from && (!until || at <= until + RECEIPT_MS));
  return turns.filter((turn) => !isReload(turn) || !isOwn(turn));
};

export const OwnReloads = { ask, end, without };
