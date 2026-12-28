import { range } from "es-toolkit";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { PressRequest, PressOutcome, PressRecord } from "../../../shared/types/press.ts";
import { PressSays } from "../../../shared/utils/press/index.ts";
import type { Caller } from "../workstream/caller.ts";
import type { Reply } from "./source.ts";
import { PressStore, type PressSlot, type PressSpot } from "./store.ts";

export interface PressContext<C> {
  card: C;
  id?: string;
  ask: PressRequest;
  author: Caller;
  name: string;
  reply: Reply;
  spot: PressSpot;
}

export type PressMade = Omit<PressOutcome, "state" | "at">;

export type PressFailed = Pick<PressOutcome, "state" | "line">;

export interface SettleOptions {
  slot: PressSlot;
  run: () => PressMade | Promise<PressMade>;
  said?: string;
  isDeclined?: boolean;
  failed?: (reason: string) => Promise<PressFailed>;
}

export interface AllOptions {
  rows: number;
  said: string;
}

const now = (): string => new Date().toISOString();

const isSettled = (outcome?: PressOutcome): boolean => !!outcome && outcome.state !== "failed";

const isOpen = (record: PressRecord, slot: PressSlot): boolean =>
  !isSettled(record.card) && !isSettled(PressStore.outcomeOf(record, slot));

// A failed press keeps the card open with what went wrong, so the error lands on the card instead of the request.
const outcomeOf = async (
  spot: PressSpot,
  { run, said, isDeclined = false, failed }: SettleOptions,
): Promise<PressOutcome> => {
  try {
    const made = await run();
    return { state: isDeclined ? "declined" : "done", at: now(), ...filled({ said }), ...made };
  } catch (error) {
    if (!(error instanceof Refusal)) console.error(`[press] ${spot.conversation} card ${spot.card} failed`, error);
    const at = now();
    const reason = errorText(error);
    return { ...(failed ? await failed(reason) : { state: "failed", line: reason }), ...filled({ said }), at };
  }
};

const settle = async (spot: PressSpot, options: SettleOptions): Promise<PressRecord> => {
  if (!isOpen(PressStore.of(spot), options.slot))
    throw new Refusal("this was pressed already, so nothing was done again", 2);
  return PressStore.write({ ...spot, slot: options.slot, outcome: await outcomeOf(spot, options) });
};

const all = (spot: PressSpot, { rows, said }: AllOptions): PressRecord => {
  const record = PressStore.of(spot);
  if (!range(rows).every((at) => isSettled(record.rows[String(at)]))) return record;
  return PressStore.write({ ...spot, slot: "card", outcome: { state: "done", at: now(), said, line: said } });
};

const declined = (spot: PressSpot): Promise<PressRecord> =>
  settle(spot, { slot: "card", said: PressSays.NO, run: () => ({ line: PressSays.NO }), isDeclined: true });

const proposer = ({ name }: Pick<PressContext<unknown>, "name">): Caller => ({ who: "YOU", proposedBy: name });

export const PressSettle = { all, declined, isOpen, proposer, settle };
