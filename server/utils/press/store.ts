import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import type { Moved } from "../../../shared/types/conversation/status.ts";
import { PressState, type PressOutcome, type PressRecord, type PressRecords } from "../../../shared/types/press.ts";

export interface PressSpot {
  conversation: string;
  turn: string;
  card: number;
}

export type PressSlot = "card" | number;

export interface PressWrite extends PressSpot {
  slot: PressSlot;
  outcome: PressOutcome;
}

const KIND = "press";

const Outcome = z.object({
  state: z.enum(PressState),
  at: z.string(),
  line: z.string(),
  said: z.string().optional(),
  channel: z.string().optional(),
  post: z.string().optional(),
  ticket: z.string().optional(),
  run: z.string().optional(),
  values: z.record(z.string(), z.string()).optional(),
  did: z.number().optional(),
}) satisfies z.ZodType<PressOutcome>;

const Records = z.record(
  z.string(),
  z.object({ card: Outcome.optional(), rows: z.record(z.string(), Outcome) }),
) satisfies z.ZodType<PressRecords>;

const keyOf = ({ turn, card }: Omit<PressSpot, "conversation">): string => `${turn}:${card}`;

const all = (conversation: string): PressRecords =>
  Documents.get({ kind: KIND, key: conversation, schema: Records }) ?? {};

const of = (spot: PressSpot): PressRecord => all(spot.conversation)[keyOf(spot)] ?? { rows: {} };

const outcomeOf = (record: PressRecord, slot: PressSlot): PressOutcome | undefined =>
  slot === "card" ? record.card : record.rows[String(slot)];

const write = ({ slot, outcome, ...spot }: PressWrite): PressRecord => {
  const records = all(spot.conversation);
  const was = records[keyOf(spot)] ?? { rows: {} };
  const next: PressRecord =
    slot === "card" ? { ...was, card: outcome } : { ...was, rows: { ...was.rows, [String(slot)]: outcome } };
  Documents.put({ kind: KIND, key: spot.conversation, value: { ...records, [keyOf(spot)]: next } });
  Events.publish({ topic: "press.changed", data: { key: spot.conversation } });
  return next;
};

/** What a press had going when the server went is over, and it can be pressed again. */
const recover = (): void => {
  for (const { key, value } of Documents.all(KIND, Records)) {
    for (const [at, { card }] of Object.entries(value)) {
      if (card?.state !== "running") continue;
      const [turn = "", nth] = at.split(/:(?=\d+$)/);
      const outcome: PressOutcome = { ...card, state: "failed", line: "Sidecar restarted while it ran" };
      write({ conversation: key, turn, card: Number(nth), slot: "card", outcome });
    }
  }
};

const carry = ({ from, to }: Moved): void => {
  const records = all(from);
  if (!Object.keys(records).length) return;
  Documents.put({ kind: KIND, key: to, value: { ...all(to), ...records } });
  Documents.drop(KIND, from);
  Events.publish({ topic: "press.changed", data: { key: to } });
};

export const PressStore = { all, carry, keyOf, of, outcomeOf, recover, write };
