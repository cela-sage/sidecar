import type { ConversationBlock } from "./blocks.ts";

export const atOf = (block: ConversationBlock): number | undefined => {
  if ("turn" in block) return block.turn.at;
  return "at" in block ? block.at : undefined;
};

export const placeOf = (blocks: ConversationBlock[], at: number): number => {
  const next = blocks.findIndex((block) => (atOf(block) ?? 0) > at);
  let place = next < 0 ? blocks.length : next;
  while (blocks[place - 1]?.kind === "worked") place -= 1;
  return place;
};
