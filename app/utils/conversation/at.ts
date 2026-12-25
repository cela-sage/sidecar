import type { ConversationBlock } from "./blocks.ts";

/** When a block was said, where it carries a time. */
export const atOf = (block: ConversationBlock): number | undefined => {
  if ("turn" in block) return block.turn.at;
  return "at" in block ? block.at : undefined;
};
