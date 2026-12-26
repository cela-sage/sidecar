import { partition, sortBy } from "es-toolkit";
import type { Helper } from "~~/shared/types/helper";
import { HelperJob } from "../../../shared/utils/helper.ts";
import { atOf, placeOf } from "./at.ts";
import type { ConversationBlock } from "./blocks.ts";

type SaidBlock = Extract<ConversationBlock, { kind: "said" }>;

const carries = (block: ConversationBlock, { id }: Helper): block is SaidBlock =>
  block.kind === "said" && !!block.turn.attached?.some((one) => one.kind === "thread" && one.post === id);

const without = (block: SaidBlock, { id }: Helper): ConversationBlock[] => {
  const attached = block.turn.attached?.filter((one) => one.kind !== "thread" || one.post !== id) ?? [];
  return block.turn.text || attached.length ? [{ ...block, turn: { ...block.turn, attached } }] : [];
};

export interface WithHelpers {
  blocks: ConversationBlock[];
  helpers: Helper[];
  /** What was said before is left out, and only a job that still goes on stands over the rest. */
  since: number;
}

const cardOf = (helper: Helper): ConversationBlock => ({
  at: Date.parse(helper.startedAt),
  helper,
  key: `helper-${helper.id}`,
  kind: "helper",
});

/** Each little one's card stands where it started, so the message that first tells of it comes without one. */
export const withHelpers = ({ blocks, helpers, since }: WithHelpers): ConversationBlock[] => {
  const [before, after] = partition(sortBy(helpers, ["startedAt"]), ({ startedAt }) => Date.parse(startedAt) < since);
  const out = [...blocks];
  const from = blocks.map(atOf).find(Boolean);
  for (const helper of after) {
    const at = Date.parse(helper.startedAt);
    if (!from || at < from) continue;
    const teller = out.find((block) => carries(block, helper));
    const isResult = !!helper.doneAt && (teller?.turn.at ?? 0) >= Date.parse(helper.doneAt);
    if (teller && !isResult) out.splice(out.indexOf(teller), 1, ...without(teller, helper));
    out.splice(placeOf(out, at), 0, cardOf(helper));
  }
  return [...before.filter(HelperJob.isOpen).map(cardOf), ...out];
};
