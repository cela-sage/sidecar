import { markdownItComponents } from "comark/plugins/components";
import { createMarkdownExit } from "markdown-exit";
import { PressCards } from "./card.ts";

export interface PressPiece {
  above: string;
  isCard: boolean;
  text: string;
}

const markdown = createMarkdownExit({ html: false }).use(markdownItComponents);

const cardLinesOf = (text: string, lines: string[]): [number, number][] =>
  markdown.parse(text, {}).flatMap(({ info, level, map, markup, type }): [number, number][] => {
    if (type !== "mdc_block_open" || level || !map || !PressCards.isAsk(info)) return [];
    const [start, end] = map;
    return lines[end]?.trim() === markup ? [[start, end + 1]] : [];
  });

const of = (text: string): PressPiece[] => {
  const lines = text.split("\n");
  const pieces: PressPiece[] = [];
  let from = 0;
  const take = (to: number, isCard = false): void => {
    const piece = lines.slice(from, to).join("\n").trim();
    if (piece) pieces.push({ above: lines.slice(0, from).join("\n"), isCard, text: piece });
    from = to;
  };
  for (const [start, end] of text.includes("::") ? cardLinesOf(text, lines) : []) {
    take(start);
    take(end, true);
  }
  take(lines.length);
  return pieces;
};

export const PressPieces = { of };
