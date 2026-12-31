import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import type { Moved } from "../../../shared/types/conversation/status.ts";
import {
  PressState,
  type PressOther,
  type PressOutcome,
  type PressRecord,
  type PressRecords,
  type PressSpot,
} from "../../../shared/types/press.ts";
import { Answer } from "../../../shared/types/question.ts";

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

const Other = z.discriminatedUnion("state", [
  z.object({ state: z.literal("looking"), at: z.string() }),
  z.object({ state: z.literal("failed"), at: z.string(), line: z.string() }),
  z.object({
    state: z.literal("done"),
    about: z.string(),
    at: z.string(),
    cameAt: z.string(),
    ideas: z.array(Answer),
    line: z.string(),
  }),
]) satisfies z.ZodType<PressOther>;

const Records = z.record(
  z.string(),
  z.object({ card: Outcome.optional(), other: Other.optional(), rows: z.record(z.string(), Outcome) }),
) satisfies z.ZodType<PressRecords>;

const keyOf = ({ turn, card }: Omit<PressSpot, "conversation">): string => `${turn}:${card}`;

const all = (conversation: string): PressRecords =>
  Documents.get({ kind: KIND, key: conversation, schema: Records }) ?? {};

const of = (spot: PressSpot): PressRecord => all(spot.conversation)[keyOf(spot)] ?? { rows: {} };

const outcomeOf = (record: PressRecord, slot: PressSlot): PressOutcome | undefined =>
  slot === "card" ? record.card : record.rows[String(slot)];

const keep = (spot: PressSpot, change: (was: PressRecord) => PressRecord): PressRecord => {
  const next = change(of(spot));
  const value = { ...all(spot.conversation), [keyOf(spot)]: next };
  Documents.put({ kind: KIND, key: spot.conversation, value });
  Events.publish({ topic: "press.changed", data: { key: spot.conversation } });
  return next;
};

const write = ({ slot, outcome, ...spot }: PressWrite): PressRecord =>
  keep(spot, (was) =>
    slot === "card" ? { ...was, card: outcome } : { ...was, rows: { ...was.rows, [String(slot)]: outcome } },
  );

const heard = (spot: PressSpot, other: PressOther): PressRecord => keep(spot, (was) => ({ ...was, other }));

/** What a press had going when the server went is over, and it can be pressed again. */
const recover = (): void => {
  for (const { key, value } of Documents.all(KIND, Records)) {
    for (const [at, { card, other }] of Object.entries(value)) {
      const [turn = "", nth] = at.split(/:(?=\d+$)/);
      const spot = { conversation: key, turn, card: Number(nth) };
      if (other?.state === "looking") heard(spot, { ...other, state: "failed", line: "Sidecar restarted meanwhile" });
      if (card?.state !== "running") continue;
      write({ ...spot, slot: "card", outcome: { ...card, state: "failed", line: "Sidecar restarted while it ran" } });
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

export const PressStore = { all, carry, heard, keyOf, of, outcomeOf, recover, write };
