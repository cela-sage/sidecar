import type { WorkedTurn } from "~~/shared/types/conversation/turn/state";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import type { PressTold } from "~~/shared/utils/press/index.ts";
import { MessageTool } from "~~/shared/utils/conversation/message/tool";
import { Plain } from "~~/shared/utils/plain";
import { Asides } from "./aside.ts";
import type { ConversationBlock, SaidBlock } from "./blocks.ts";

export interface FoldOptions {
  blocks: ConversationBlock[];
  isLive: boolean;
}

export interface FoldedBlocks {
  blocks: ConversationBlock[];
  doing: { key?: string; turns: ConversationTurn[] };
}

type Starter = "user" | "other";

const WORK = new Set<ConversationBlock["kind"]>(["said", "group", "tools"]);
const WORDS = new Set<ConversationTurn["kind"]>(["answer", "narration"]);

const turnsOf = (block: ConversationBlock): ConversationTurn[] => {
  if (block.kind === "group" || block.kind === "tools") return block.turns;
  return block.kind === "said" || block.kind === "note" ? [block.turn] : [];
};

const isSaid = (block: ConversationBlock): block is SaidBlock => block.kind === "said";

const isAnswer = (block: ConversationBlock): boolean => isSaid(block) && block.turn.kind === "answer";

const isSpoken = (block: ConversationBlock): boolean =>
  isAnswer(block) || (isSaid(block) && block.turn.kind === "message");

const isJob = (block: ConversationBlock): boolean => turnsOf(block)[0]?.via === "job";

const starterOf = (block: ConversationBlock): Starter | undefined => {
  if (block.kind === "you") return "user";
  return isJob(block) || (block.kind === "aside" && !block.isJoined) ? "other" : undefined;
};

const isOpening = (block: ConversationBlock, hasSpoken: boolean): boolean => {
  if (block.kind === "you") return !block.turn.joined && !block.turn.queued;
  return hasSpoken && starterOf(block) === "other";
};

const saidIn = ({ turn }: SaidBlock): string => (turn.text.trim() === MessageTool.DONE ? "" : Plain.of(turn.text));

const isAfter = (block: ConversationBlock): boolean => turnsOf(block).some((turn) => turn.isAfter);

const isNod = (block?: ConversationBlock): boolean => block?.kind === "you" && !block.text && !block.images.length;

const keyOf = (work: ConversationBlock[]): string | undefined => work[0] && `work-${work[0].key}`;

const isWork = ({ turns, hasSpoken }: { turns: ConversationTurn[]; hasSpoken: boolean }): boolean =>
  turns.some(({ kind }) => kind === "acting" || (WORDS.has(kind) && !hasSpoken));

// Words to another agent or about an ended job are no message to the user, so they stay on the line of their work.
export const fold = ({ blocks, isLive }: FoldOptions): FoldedBlocks => {
  const out: ConversationBlock[] = [];
  let work: ConversationBlock[] = [];
  let hasSpoken = false;
  let hasAnswered = false;
  let starter: Starter | undefined;

  const close = (worked?: WorkedTurn): void => {
    const words = hasSpoken ? undefined : work.filter(isSaid).findLast(({ turn }) => WORDS.has(turn.kind));
    const last = starter === "other" ? undefined : words;
    const said = words && !last ? saidIn(words) : undefined;
    if (last) out.push(last);
    const turns = work.filter((block) => block !== last).flatMap(turnsOf);
    const key = keyOf(work) ?? `worked-${worked?.at}`;
    const isWorth = isWork({ turns, hasSpoken });
    if (isWorth || worked)
      out.push({ kind: "worked", key, ...filled({ said, worked }), ...(isWorth ? { work: turns } : {}) });
    work = [];
    hasSpoken = false;
    hasAnswered = false;
    starter = undefined;
  };

  for (const [at, block] of blocks.entries()) {
    if (block.kind === "worked") {
      const isOver = hasSpoken || hasAnswered || starter === "user";
      if (isOver || blocks[at + 1]?.kind !== "aside") close(block.worked);
      continue;
    }
    if ((hasAnswered && !isAfter(block)) || isOpening(block, hasSpoken)) {
      close();
      hasSpoken = isNod(block);
    }
    const by = starterOf(block);
    if (by === "user") starter = by;
    else starter ??= by;
    if (starter === "other" && isAnswer(block)) {
      work.push(block);
      hasAnswered = true;
    } else if (isSpoken(block)) {
      out.push(block);
      hasSpoken = true;
      hasAnswered = isAnswer(block);
    } else if (WORK.has(block.kind) || isJob(block)) work.push(block);
    else out.push(block);
  }
  if (isLive && !hasAnswered) {
    const key = keyOf(work);
    return { blocks: out, doing: { turns: work.flatMap(turnsOf), ...filled({ key }) } };
  }
  close();
  return { blocks: out, doing: { turns: [] } };
};

const isReaction = (block?: ConversationBlock): boolean =>
  isNod(block) ||
  (!!block && isSaid(block) && block.turn.kind === "message" && !block.turn.text && !block.turn.attached?.length);

const placeOfCard = (out: ConversationBlock[], { about, channel }: PressTold): number => {
  const from = out.findLastIndex(({ kind }) => kind === "you") + 1;
  const holds = (block: ConversationBlock): boolean => {
    const texts = isSaid(block) ? [block.turn.text, Plain.of(block.turn.text)] : [];
    return about.split(", ").every((name) => texts.some((text) => text.includes(name)));
  };
  return channel ? -1 : out.findLastIndex((block, at) => at >= from && holds(block));
};

export const join = (blocks: ConversationBlock[]): ConversationBlock[] => {
  const out: ConversationBlock[] = [];
  for (const [at, block] of blocks.entries()) {
    if (isReaction(block) || (block.kind === "worked" && !block.work && isReaction(blocks[at - 1]))) continue;
    const place = block.kind === "you" && block.told ? placeOfCard(out, block.told) : -1;
    const card = out[place];
    if (block.kind === "you" && card && isSaid(card)) {
      if (block.turn.queued) out.splice(place, 1, { ...card, isUnheard: true });
      continue;
    }
    const last = out.at(-1);
    const aside = block.kind === "aside" && last?.kind === "aside" && Asides.joined(last.aside, block.aside);
    if (block.kind === "worked" && !block.work && last && isSaid(last) && !last.worked)
      out.splice(-1, 1, { ...last, worked: block.worked });
    else if (aside && last) out.splice(-1, 1, { ...last, ...block, key: last.key, aside });
    else out.push(block);
  }
  return out;
};
