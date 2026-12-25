import type { WorkedTurn } from "~~/shared/types/board";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { Asides } from "./aside.ts";
import type { ConversationBlock } from "./blocks.ts";

export interface FoldOptions {
  blocks: ConversationBlock[];
  isLive: boolean;
}

export interface FoldedBlocks {
  blocks: ConversationBlock[];
  /** What the running turn has done so far, under the name its line keeps once the turn is over. */
  doing: { key?: string; turns: ConversationTurn[] };
}

type SaidBlock = Extract<ConversationBlock, { kind: "said" }>;

const WORK = new Set<ConversationBlock["kind"]>(["said", "group", "tools"]);

const turnsOf = (block: ConversationBlock): ConversationTurn[] => {
  if (block.kind === "group" || block.kind === "tools") return block.turns;
  return block.kind === "said" ? [block.turn] : [];
};

const isSaid = (block: ConversationBlock): block is SaidBlock => block.kind === "said";

const isAnswer = (block: ConversationBlock): boolean => isSaid(block) && block.turn.kind === "answer";

const isSpoken = (block: ConversationBlock): boolean =>
  isAnswer(block) || (isSaid(block) && block.turn.kind === "message");

// Someone who writes into a running turn joins it, and a note from another agent waits for the answer it leads to.
const isOpening = (block: ConversationBlock, hasSpoken: boolean): boolean => {
  if (block.kind === "you") return !block.turn.joined && !block.turn.queued;
  return block.kind === "aside" && hasSpoken && !block.isJoined;
};

// Work a Stop hook asked for once the turn had its answer stays with that turn.
const isAfter = (block: ConversationBlock): boolean => turnsOf(block).some((turn) => turn.isAfter);

// The user's reaction stands on the bubble they gave it to and asks for no answer, so its turn opens on nothing and owes no words.
const isNod = (block?: ConversationBlock): boolean => block?.kind === "you" && !block.text && !block.images.length;

const keyOf = (work: ConversationBlock[]): string | undefined => work[0] && `work-${work[0].key}`;

// Beside a message, words with no step among them are a sign-off, which nobody opens a line for.
const isWork = ({ turns, hasSpoken }: { turns: ConversationTurn[]; hasSpoken: boolean }): boolean =>
  turns.some(({ kind }) => kind === "acting" || (kind === "narration" && !hasSpoken));

/** A chat as what was said in it, with everything an agent did for a turn behind one line at its end. */
export const fold = ({ blocks, isLive }: FoldOptions): FoldedBlocks => {
  const out: ConversationBlock[] = [];
  let work: ConversationBlock[] = [];
  let hasSpoken = false;
  let hasAnswered = false;

  const close = (worked?: WorkedTurn): void => {
    const last = hasSpoken ? undefined : work.findLast((block) => isSaid(block) && block.turn.kind === "narration");
    if (last) out.push(last);
    const turns = work.filter((block) => block !== last).flatMap(turnsOf);
    const key = keyOf(work) ?? `worked-${worked?.at}`;
    const isWorth = isWork({ turns, hasSpoken });
    if (isWorth || worked)
      out.push({ kind: "worked", key, ...filled({ worked }), ...(isWorth ? { work: turns } : {}) });
    work = [];
    hasSpoken = false;
    hasAnswered = false;
  };

  for (const [at, block] of blocks.entries()) {
    if (block.kind === "worked") {
      if (hasSpoken || blocks[at + 1]?.kind !== "aside") close(block.worked);
      continue;
    }
    if ((hasAnswered && !isAfter(block)) || isOpening(block, hasSpoken)) {
      close();
      hasSpoken = isNod(block);
    }
    if (isSpoken(block)) {
      out.push(block);
      hasSpoken = true;
      hasAnswered = isAnswer(block);
    } else if (WORK.has(block.kind)) work.push(block);
    else out.push(block);
  }
  if (isLive && !hasAnswered) {
    const key = keyOf(work);
    return { blocks: out, doing: { turns: work.flatMap(turnsOf), ...filled({ key }) } };
  }
  close();
  return { blocks: out, doing: { turns: [] } };
};

// The emoji of a message that only reacts stands on the user's own words.
const isReaction = (block?: ConversationBlock): boolean =>
  isNod(block) ||
  (!!block && isSaid(block) && block.turn.kind === "message" && !block.turn.text && !block.turn.attached?.length);

// What a turn cost belongs to the last words it ended in, where no work of its own holds a line for it.
// Asides of one talk in a row read as one line.
export const join = (blocks: ConversationBlock[]): ConversationBlock[] => {
  const out: ConversationBlock[] = [];
  for (const [at, block] of blocks.entries()) {
    if (isReaction(block) || (block.kind === "worked" && !block.work && isReaction(blocks[at - 1]))) continue;
    const last = out.at(-1);
    const aside = block.kind === "aside" && last?.kind === "aside" && Asides.joined(last.aside, block.aside);
    if (block.kind === "worked" && !block.work && last && isSaid(last) && !last.worked)
      out.splice(-1, 1, { ...last, worked: block.worked });
    else if (aside && last) out.splice(-1, 1, { ...last, ...block, key: last.key, aside });
    else out.push(block);
  }
  return out;
};
