import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { PressRequest, PressOutcome, PressRecord } from "../../../shared/types/press.ts";
import type { Caller } from "../workstream/caller.ts";
import { PressStore, type PressSlot, type PressSpot } from "./store.ts";

export interface PressContext<C> {
  card: C;
  id?: string;
  ask: PressRequest;
  author: Caller;
  name: string;
  spot: PressSpot;
}

export type PressMade = Omit<PressOutcome, "state" | "at">;

export type PressFailed = Pick<PressOutcome, "state" | "line">;

export interface SettleOptions {
  slot: PressSlot;
  run: () => PressMade | Promise<PressMade>;
  isDeclined?: boolean;
  failed?: (reason: string) => Promise<PressFailed>;
}

const isSettled = (outcome?: PressOutcome): boolean => !!outcome && outcome.state !== "failed";

const isOpen = (record: PressRecord, slot: PressSlot): boolean =>
  !isSettled(record.card) && !isSettled(PressStore.outcomeOf(record, slot));

// A failed press keeps the card open with what went wrong, so the error lands on the card instead of the request.
const outcomeOf = async (
  spot: PressSpot,
  { run, isDeclined = false, failed }: SettleOptions,
): Promise<PressOutcome> => {
  try {
    const made = await run();
    return { state: isDeclined ? "declined" : "done", at: new Date().toISOString(), ...made };
  } catch (error) {
    if (!(error instanceof Refusal)) console.error(`[press] ${spot.conversation} card ${spot.card} failed`, error);
    const at = new Date().toISOString();
    const reason = errorText(error);
    return { ...(failed ? await failed(reason) : { state: "failed", line: reason }), at };
  }
};

const settle = async (spot: PressSpot, options: SettleOptions): Promise<PressRecord> => {
  if (!isOpen(PressStore.of(spot), options.slot))
    throw new Refusal("this was pressed already, so nothing was done again", 2);
  return PressStore.write({ ...spot, slot: options.slot, outcome: await outcomeOf(spot, options) });
};

const declined = (spot: PressSpot): Promise<PressRecord> =>
  settle(spot, { slot: "card", run: () => ({ line: "Not now" }), isDeclined: true });

const proposer = ({ name }: Pick<PressContext<unknown>, "name">): Caller => ({ who: "YOU", proposedBy: name });

export const PressSettle = { declined, isOpen, proposer, settle };
