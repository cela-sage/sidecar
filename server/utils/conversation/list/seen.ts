import z from "zod";
import { Documents } from "../../../db/documents.ts";
import * as Events from "../../../db/events.ts";
import type { Unseen } from "../../../../shared/types/events.ts";
import { filled } from "../../../../shared/utils/filled.ts";

const KIND = "seen";
const FIRST = "wrote-first";

const firstOf = (key: string): number | undefined => Documents.get({ kind: FIRST, key, schema: z.number() });

const unseenOf = (key: string, endedAt: number): Unseen => ({ endedAt, ...filled({ firstAt: firstOf(key) }) });

const snapshot = (): Record<string, Unseen> =>
  Object.fromEntries(Documents.all(KIND, z.number()).map(({ key, value }) => [key, unseenOf(key, value)]));

const publish = (key: string, unseen?: Unseen): void =>
  Events.publish({ topic: "conversation.unseen", key, data: { key, ...filled({ unseen }) } });

const first = (key: string, at: number): void => {
  if (!firstOf(key)) Documents.put({ kind: FIRST, key, value: at, at });
};

const ended = (key: string, at = Date.now()): void => {
  Documents.put({ kind: KIND, key, value: at, at });
  publish(key, unseenOf(key, at));
};

// A look clears the turn it saw and no newer one, so a click that races a turn ending leaves its dot.
const see = (key: string, endedAt: number): void => {
  const stored = Documents.get({ kind: KIND, key, schema: z.number() });
  if (!stored || stored > endedAt) return;
  Documents.drop(KIND, key);
  if ((firstOf(key) ?? 0) <= endedAt) Documents.drop(FIRST, key);
  publish(key);
};

const isAlone = (key: string, at: number): boolean =>
  firstOf(key) === at && Documents.get({ kind: KIND, key, schema: z.number() }) === at;

export const Seen = { ended, first, isAlone, see, snapshot };
