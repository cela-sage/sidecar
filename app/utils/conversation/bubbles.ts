import {
  MessagePieces,
  type MessagePiece,
  type MessagePiecesOptions,
} from "~~/shared/utils/conversation/message/pieces.ts";

export interface Bubble extends MessagePiece {
  isRich: boolean;
}

interface SpokenTurn {
  kind?: string;
  text: string;
}

type Words = Pick<Bubble, "isRich" | "text">;

const APART = 5;
const SHORT_CHARS = 320;

const FENCE = /^\s{0,3}(?:```|~~~)/;
const RICH = /^\s{0,3}(?:[-*+] |\d+[.)] |#{1,6} |>|:{2,}|<|\[[^\]]+\]:)|^\s{4,}\S/m;

const chunksOf = (text: string): string[] => {
  const chunks: string[] = [];
  let lines: string[] = [];
  let isFenced = false;
  const close = (): void => {
    if (lines.length) chunks.push(lines.join("\n"));
    lines = [];
  };
  for (const line of text.split("\n")) {
    if (FENCE.test(line)) isFenced = !isFenced;
    if (!line.trim() && !isFenced) close();
    else lines.push(line);
  }
  close();
  return chunks;
};

const isPlain = (chunk: string): boolean => !RICH.test(chunk) && !FENCE.test(chunk);

const wholeOf = (text: string): Words => ({ text, isRich: !chunksOf(text).every(isPlain) });

const apartOf = (text: string): Words[] => {
  const chunks = chunksOf(text);
  if (chunks.every(isPlain) && chunks.length <= APART && chunks.every((chunk) => chunk.length <= SHORT_CHARS))
    return chunks.map((chunk) => ({ text: chunk, isRich: false }));
  return [wholeOf(text)];
};

const ofTurn = ({ kind, text }: SpokenTurn, options: MessagePiecesOptions = {}): Bubble[] =>
  MessagePieces.of(text, options).flatMap((piece): Bubble[] => {
    if (piece.kind !== "words") return [{ ...piece, isRich: piece.kind === "attached" }];
    const words = kind === "message" ? [wholeOf(piece.text)] : apartOf(piece.text);
    return words.map((one) => ({ ...piece, ...one }));
  });

const endCardOf = ({ text }: SpokenTurn): number | undefined => {
  const pieces = MessagePieces.of(text);
  return pieces.at(-1)?.kind === "card" ? pieces.filter(({ kind }) => kind === "card").length - 1 : undefined;
};

export const Bubbles = { endCardOf, ofTurn };
