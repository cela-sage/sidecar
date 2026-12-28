import { MessagePieces, type MessagePieceKind } from "~~/shared/utils/conversation/message/pieces.ts";

interface Words {
  text: string;
  isRich: boolean;
}

export interface Bubble extends Words {
  above: string;
  kind: MessagePieceKind;
}

interface SpokenTurn {
  kind?: string;
  text: string;
}

const APART = 5;
const SHORT_CHARS = 320;

const FENCE = /^\s{0,3}(?:```|~~~)/;
const RICH =
  /^\s{0,3}(?:[-*+] |\d+[.)] |#{1,6} |>|\||:{2,}|<|!\[|\[[^\]]+\]:|(?:-{3,}|\*{3,}|_{3,})\s*$)|^\s{4,}\S|^\s*\|.*\|\s*$/m;

const chunksOf = (text: string): string[] => {
  const chunks: string[] = [];
  let lines: string[] = [];
  let isFenced = false;
  const close = (): void => {
    if (lines.length) chunks.push(lines.join("\n"));
    lines = [];
  };
  for (const line of text.trim().split("\n")) {
    if (FENCE.test(line)) isFenced = !isFenced;
    if (!line.trim() && !isFenced) close();
    else lines.push(line);
  }
  close();
  return chunks;
};

const isPlain = (chunk: string): boolean => !RICH.test(chunk) && !FENCE.test(chunk);

const wholeOf = (text: string): Words => ({ text, isRich: !chunksOf(text).every(isPlain) });

const of = (text: string): Words[] => {
  const chunks = chunksOf(text);
  if (chunks.every(isPlain) && chunks.length <= APART && chunks.every((chunk) => chunk.length <= SHORT_CHARS))
    return chunks.map((chunk) => ({ text: chunk, isRich: false }));
  return [wholeOf(text)];
};

const ofTurn = ({ kind, text }: SpokenTurn): Bubble[] => {
  const wordsOf = kind === "message" ? (words: string): Words[] => [wholeOf(words)] : of;
  return MessagePieces.of(text).flatMap((piece): Bubble[] =>
    piece.kind === "words"
      ? wordsOf(piece.text).map((words) => ({ ...words, above: piece.above, kind: piece.kind }))
      : [{ ...piece, isRich: piece.kind === "attached" }],
  );
};

const endCardOf = ({ text }: SpokenTurn): number | undefined => {
  const pieces = MessagePieces.of(text);
  return pieces.at(-1)?.kind === "card" ? pieces.filter(({ kind }) => kind === "card").length - 1 : undefined;
};

export const Bubbles = { endCardOf, ofTurn };
