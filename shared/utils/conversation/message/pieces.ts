import { markdownItComponents } from "comark/plugins/components";
import { createMarkdownExit } from "markdown-exit";
import { InkRegistry } from "../../markdown/registry.ts";
import { PressCards } from "../../press/card.ts";

export type MessagePieceKind = "attached" | "card" | "row" | "words";

export interface MessagePiece {
  above: string;
  kind: MessagePieceKind;
  text: string;
}

interface Block {
  end: number;
  isJoining: boolean;
  kind: MessagePieceKind;
  start: number;
}

const BUBBLES = { own: "row", shared: "attached" } as const;

const markdown = createMarkdownExit({ html: false }).use(markdownItComponents);

const kindOf = (name: string): MessagePieceKind | undefined => {
  if (name === "button" || PressCards.isAsk(name)) return "card";
  const bubble = InkRegistry.of(name)?.bubble;
  return bubble && BUBBLES[bubble];
};

const blocksOf = (text: string, lines: string[]): Block[] =>
  markdown.parse(text, {}).flatMap(({ info, level, map, markup, type }): Block[] => {
    const kind = kindOf(info);
    if (type !== "mdc_block_open" || level || !map || !kind) return [];
    const [start, end] = map;
    if (lines[end]?.trim() !== markup) return [];
    return [{ end: end + 1, isJoining: kind === "attached" || info === "button", kind, start }];
  });

// Parts written one after the other share a bubble, as buttons share a card, until words stand between them.
const joined = (blocks: Block[], lines: string[]): Block[] => {
  const out: Block[] = [];
  for (const block of blocks) {
    const last = out.at(-1);
    const isTouching = !!last && !lines.slice(last.end, block.start).some((line) => line.trim());
    if (isTouching && last.kind === block.kind && last.isJoining && block.isJoining) last.end = block.end;
    else out.push({ ...block });
  }
  return out;
};

const of = (text: string): MessagePiece[] => {
  const lines = text.split("\n");
  const pieces: MessagePiece[] = [];
  let from = 0;
  const take = (to: number, kind: MessagePieceKind = "words"): void => {
    const piece = lines.slice(from, to).join("\n").trim();
    if (piece) pieces.push({ above: lines.slice(0, from).join("\n"), kind, text: piece });
    from = to;
  };
  for (const { end, kind, start } of text.includes("::") ? joined(blocksOf(text, lines), lines) : []) {
    take(start);
    take(end, kind);
  }
  take(lines.length);
  return pieces;
};

export const MessagePieces = { of };
