import { Moves } from "../conversation/list/move.ts";
import { PressSettle } from "./settle.ts";
import { PressStore } from "./store.ts";
import { PressVersions } from "./versions.ts";

export interface PressClosing {
  conversation: string;
  id: string;
  /** What the card says once nobody has to press it. */
  line: string;
}

/** Whether a card still waits for its press, or nothing where it is not written. */
const isOpen = async ({ conversation, id }: Omit<PressClosing, "line">): Promise<boolean | undefined> => {
  const spot = await PressVersions.newestOf(Moves.latest(conversation), id);
  return spot && PressSettle.isOpen(PressStore.of(spot), "card");
};

/** Closes a card that waits for a press nobody has to make any more. */
const close = async ({ conversation, id, line }: PressClosing): Promise<void> => {
  const spot = await PressVersions.newestOf(Moves.latest(conversation), id);
  if (!spot || !PressSettle.isOpen(PressStore.of(spot), "card")) return;
  PressStore.write({ ...spot, slot: "card", outcome: { state: "done", at: new Date().toISOString(), line } });
};

export const PressClose = { close, isOpen };
