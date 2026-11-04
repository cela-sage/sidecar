import type { ConversationBlock } from "./conversation-blocks.ts";
import type { ConversationTurn } from "./conversation-turn.ts";
import { ProseFolds } from "./prose-folds.ts";
import { ToolRows } from "./tool-rows.ts";

export interface FoldedStub {
  kind: "fold";
  key: string;
  id: string;
  of: "tools" | "turn";
  lead?: string;
  words: string;
  meta: string;
}

export type ShownBlock = (ConversationBlock & { fold?: string }) | FoldedStub;

export interface ShownOf {
  blocks: ConversationBlock[];
  hidden: ReadonlySet<string>;
  results: Map<string, ConversationTurn>;
  clock: Intl.DateTimeFormat;
}

const isHead = ({ kind }: ConversationBlock): boolean => kind === "you" || kind === "channel";

const turnsOf = (blocks: ConversationBlock[]): ConversationBlock[][] => {
  const turns: ConversationBlock[][] = [[]];
  for (const block of blocks) {
    if (isHead(block)) turns.push([]);
    turns.at(-1)?.push(block);
  }
  return turns;
};

// A turn that holds a question or a permission prompt waits on the reader, so it never folds.
const of = ({ blocks, hidden, results, clock }: ShownOf): ShownBlock[] => {
  const inside = (turn: ConversationBlock[]): ShownBlock[] =>
    turn.map((block): ShownBlock => {
      if (block.kind !== "tools") return block;
      const id = `tools/${block.key}`;
      if (!hidden.has(id)) return { ...block, fold: id };
      const labels = ToolRows.of({ turns: block.turns, results, isBusy: false }).map((row) => row.label);
      return {
        kind: "fold",
        key: `fold-${id}`,
        id,
        of: "tools",
        words: labels.join(", "),
        meta: `tools · ${ProseFolds.count(block.turns.length, "call")}`,
      };
    });

  return turnsOf(blocks).flatMap((turn): ShownBlock[] => {
    const [head, ...rest] = turn;
    if (!head || !isHead(head) || rest.some(({ kind }) => kind === "asking")) return inside(turn);
    const id = `turn/${head.key}`;
    if (!hidden.has(id)) return [{ ...head, fold: id }, ...inside(rest)];
    const [lead, when] =
      head.kind === "you" ? [head.text, [clock.format(head.turn.at)]] : [head.kind === "channel" ? head.words : "", []];
    const meta = ["turn", ProseFolds.count(rest.length, "block"), ...when].join(" · ");
    return [{ kind: "fold", key: `fold-${id}`, id, of: "turn", lead: lead.replace(/\s+/g, " ").trim(), words: "", meta }];
  });
};

export const ConversationFolds = { of };
