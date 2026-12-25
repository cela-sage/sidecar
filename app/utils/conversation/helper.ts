import { sortBy } from "es-toolkit";
import type { Helper } from "~~/shared/types/helper";
import { atOf } from "./at.ts";
import type { ConversationBlock } from "./blocks.ts";

type SaidBlock = Extract<ConversationBlock, { kind: "said" }>;

const carries = (block: ConversationBlock, { id }: Helper): block is SaidBlock =>
  block.kind === "said" && !!block.turn.attached?.some((one) => one.kind === "thread" && one.post === id);

const without = (block: SaidBlock, { id }: Helper): ConversationBlock[] => {
  const attached = block.turn.attached?.filter((one) => one.kind !== "thread" || one.post !== id) ?? [];
  return block.turn.text || attached.length ? [{ ...block, turn: { ...block.turn, attached } }] : [];
};

// What a turn did stands on one line at its end, so a card goes above that line.
const placeOf = (blocks: ConversationBlock[], at: number): number => {
  const next = blocks.findIndex((block) => (atOf(block) ?? 0) > at);
  let place = next < 0 ? blocks.length : next;
  while (blocks[place - 1]?.kind === "worked") place -= 1;
  return place;
};

/** Each little one's card stands where it started, so the message that first tells of it comes without one. */
export const withHelpers = (blocks: ConversationBlock[], helpers: Helper[]): ConversationBlock[] => {
  const out = [...blocks];
  const from = blocks.map(atOf).find(Boolean);
  for (const helper of sortBy(helpers, ["startedAt"])) {
    const at = Date.parse(helper.startedAt);
    if (!from || at < from) continue;
    const teller = out.find((block) => carries(block, helper));
    const isResult = !!helper.doneAt && (teller?.turn.at ?? 0) >= Date.parse(helper.doneAt);
    if (teller && !isResult) out.splice(out.indexOf(teller), 1, ...without(teller, helper));
    out.splice(placeOf(out, at), 0, { kind: "helper", key: `helper-${helper.id}`, at, helper });
  }
  return out;
};
