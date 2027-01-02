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

const WORK = new Set<ConversationBlock["kind"]>(["said", "group", "tools"]);

const turnsOf = (block: ConversationBlock): ConversationTurn[] => {
  if (block.kind === "group" || block.kind === "tools") return block.turns;
  return block.kind === "said" || block.kind === "note" ? [block.turn] : [];
};

const isSaid = (block: ConversationBlock): block is SaidBlock => block.kind === "said";

const isAnswer = (block: ConversationBlock): boolean => isSaid(block) && block.turn.kind === "answer";

const isSpoken = (block: ConversationBlock): boolean =>
  isAnswer(block) || (isSaid(block) && block.turn.kind === "message");

const isJob = (block: ConversationBlock): boolean => turnsOf(block)[0]?.via === "job";

const isOpening = (block: ConversationBlock, hasSpoken: boolean): boolean => {
  if (block.kind === "allowed" || block.kind === "assigned") return true;
  if (block.kind === "you") return !block.turn.joined && !block.turn.queued;
  return hasSpoken && (isJob(block) || (block.kind === "aside" && !block.isJoined));
};

const isAfter = (block: ConversationBlock): boolean => turnsOf(block).some((turn) => turn.isAfter);

const isNod = (block?: ConversationBlock): boolean =>
  block?.kind === "you" && !block.text && !block.media.paths.length && !block.media.pages.length;

const isRemark = ({ kind, text }: ConversationTurn): boolean =>
  kind === "narration" && text.trim() !== MessageTool.DONE;

const keyOf = (work: ConversationBlock[]): string | undefined => work[0] && `work-${work[0].key}`;

const isWork = ({ turns, hasSpoken }: { turns: ConversationTurn[]; hasSpoken: boolean }): boolean =>
  turns.some((turn) => turn.kind === "acting" || (isRemark(turn) && !hasSpoken));

export const fold = ({ blocks, isLive }: FoldOptions): FoldedBlocks => {
  const out: ConversationBlock[] = [];
  let work: ConversationBlock[] = [];
  let hasSpoken = false;
  let hasAnswered = false;

  const close = (worked?: WorkedTurn): void => {
    const last = hasSpoken ? undefined : work.findLast((block) => isSaid(block) && isRemark(block.turn));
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

// What a press ran can end after the user has written something else, so its card may stand further up.
const placeOfCard = (out: ConversationBlock[], { about, channel, more }: PressTold): number => {
  const from = more ? 0 : out.findLastIndex(({ kind }) => kind === "you") + 1;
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
