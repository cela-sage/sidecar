export interface Bubble {
  text: string;
  isRich: boolean;
}

interface SpokenTurn {
  attached?: readonly unknown[];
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

const wholeOf = (text: string): Bubble => ({ text, isRich: !chunksOf(text).every(isPlain) });

/** An answer as the messages it reads as: short paragraphs one by one, anything richer in one piece. */
const of = (text: string): Bubble[] => {
  const chunks = chunksOf(text);
  if (chunks.every(isPlain) && chunks.length <= APART && chunks.every((chunk) => chunk.length <= SHORT_CHARS))
    return chunks.map((chunk) => ({ text: chunk, isRich: false }));
  return [wholeOf(text)];
};

/** The bubbles of what an agent said: a message stays the one it was sent as, also when it only carries something. */
const ofTurn = ({ attached, kind, text }: SpokenTurn): Bubble[] => {
  if (kind !== "message") return of(text);
  return text || attached?.length ? [wholeOf(text)] : [];
};

export const Bubbles = { of, ofTurn };
