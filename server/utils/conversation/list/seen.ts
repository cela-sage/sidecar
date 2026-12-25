import z from "zod";
import { Documents } from "../../../db/documents.ts";
import * as Events from "../../../db/events.ts";
import { filled } from "../../../../shared/utils/filled.ts";

const KIND = "seen";

const snapshot = (): Record<string, number> =>
  Object.fromEntries(Documents.all(KIND, z.number()).map(({ key, value }) => [key, value]));

const publish = (key: string, endedAt?: number): void =>
  Events.publish({ topic: "conversation.unseen", key, data: { key, ...filled({ endedAt }) } });

const ended = (key: string, at = Date.now()): void => {
  Documents.put({ kind: KIND, key, value: at, at });
  publish(key, at);
};

// A look clears the turn it saw and no newer one, so a click that races a turn ending leaves its dot.
const see = (key: string, endedAt: number): void => {
  const stored = Documents.get({ kind: KIND, key, schema: z.number() });
  if (!stored || stored > endedAt) return;
  Documents.drop(KIND, key);
  publish(key);
};

export const Seen = { ended, see, snapshot };
