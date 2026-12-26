import type { ConversationBlock } from "./blocks.ts";

/** When a block was said, where it carries a time. */
export const atOf = (block: ConversationBlock): number | undefined => {
  if ("turn" in block) return block.turn.at;
  return "at" in block ? block.at : undefined;
};

/** Where what happened at a time goes. What a turn did stands on one line at its end, so it goes above that line. */
export const placeOf = (blocks: ConversationBlock[], at: number): number => {
  const next = blocks.findIndex((block) => (atOf(block) ?? 0) > at);
  let place = next < 0 ? blocks.length : next;
  while (blocks[place - 1]?.kind === "worked") place -= 1;
  return place;
};

/** Words of the same chat that were said in another place. */
export interface SaidElsewhere {
  at: number;
  said: ConversationBlock[];
}

/** Puts what was said elsewhere where it falls among the rest. */
export const withElsewhere = (blocks: ConversationBlock[], { at, said }: SaidElsewhere): ConversationBlock[] =>
  blocks.toSpliced(placeOf(blocks, at), 0, ...said);
