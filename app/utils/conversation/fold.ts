import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { Asides } from "./aside.ts";
import type { ConversationBlock } from "./blocks.ts";

export interface FoldOptions {
  blocks: ConversationBlock[];
  isLive: boolean;
}

export interface FoldedBlocks {
  blocks: ConversationBlock[];
  doing: ConversationTurn[];
}

type SaidBlock = Extract<ConversationBlock, { kind: "said" }>;

const REMARK_CHARS = 320;
const WORK = new Set<ConversationBlock["kind"]>(["said", "group", "tools"]);

const turnsOf = (block: ConversationBlock): ConversationTurn[] => {
  if (block.kind === "group" || block.kind === "tools") return block.turns;
  return block.kind === "said" ? [block.turn] : [];
};

const isSaid = (block: ConversationBlock): block is SaidBlock => block.kind === "said";

// A turn reads as its last answer, which carries the work behind it.
const foldRun = (run: ConversationBlock[]): ConversationBlock[] => {
  const answer = run.findLast(isSaid);
  const work = run.filter((block) => block !== answer).flatMap(turnsOf);
  if (!answer || !work.some((turn) => turn.kind === "acting")) return run;
  return [{ ...answer, work }];
};

const isAnswer = (block?: ConversationBlock): block is SaidBlock =>
  !!block && isSaid(block) && block.turn.kind === "answer";

// More than a remark on the way to the next step, so it is worth a bubble before the turn ends.
const isLong = (block?: ConversationBlock): block is SaidBlock =>
  !!block && isSaid(block) && (block.turn.text.length > REMARK_CHARS || /\n\s*\n\s*\S/.test(block.turn.text));

// What a running turn says before its answer may still be thinking out loud, so it stays with the work until the turn ends or the words outgrow a remark.
// A note from another agent cuts into a turn, so the work before it waits for the answer it leads to.
export const fold = ({ blocks, isLive }: FoldOptions): FoldedBlocks => {
  const out: ConversationBlock[] = [];
  let run: ConversationBlock[] = [];
  for (const [at, block] of blocks.entries()) {
    if (WORK.has(block.kind)) {
      run.push(block);
      continue;
    }
    const isCutShort = block.kind === "worked" && blocks[at + 1]?.kind === "aside";
    if ((block.kind === "aside" || isCutShort) && !run.some(isAnswer)) {
      if (!isCutShort) out.push(block);
      continue;
    }
    out.push(...foldRun(run), block);
    run = [];
  }
  if (!isLive) return { blocks: [...out, ...foldRun(run)], doing: [] };
  const settled = run.findLastIndex(isAnswer) + 1;
  const last = run.at(-1);
  const answer = run.length > settled && isLong(last) ? [last] : [];
  const work = run.slice(settled, run.length - answer.length);
  return { blocks: [...out, ...foldRun(run.slice(0, settled)), ...answer], doing: work.flatMap(turnsOf) };
};

// What a turn cost belongs to the answer it ended in, and only a turn with no answer keeps a line of its own.
// Asides of one talk in a row read as one line.
export const join = (blocks: ConversationBlock[]): ConversationBlock[] => {
  const out: ConversationBlock[] = [];
  for (const block of blocks) {
    const last = out.at(-1);
    const aside = block.kind === "aside" && last?.kind === "aside" && Asides.joined(last.aside, block.aside);
    if (block.kind === "worked" && last && isSaid(last) && !last.worked)
      out.splice(-1, 1, { ...last, worked: block.worked });
    else if (aside && last) out.splice(-1, 1, { ...last, ...block, key: last.key, aside });
    else out.push(block);
  }
  return out;
};
