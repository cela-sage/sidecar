export interface Bubble {
  text: string;
  isRich: boolean;
  /** How many blocks show before the rest is asked for. */
  shown?: number;
}

interface SpokenTurn {
  attached?: readonly unknown[];
  kind?: string;
  text: string;
}

const APART = 5;
const SHORT_CHARS = 320;
const LEAD_CHARS = 360;
const LONG_CHARS = 600;
const START_CHARS = 80;
const POST = { chars: 420, lines: 8 };

const FENCE = /^\s{0,3}(?:```|~~~)/;
const RICH =
  /^\s{0,3}(?:[-*+] |\d+[.)] |#{1,6} |>|\||:{2,}|<|!\[|\[[^\]]+\]:|(?:-{3,}|\*{3,}|_{3,})\s*$)|^\s{4,}\S|^\s*\|.*\|\s*$/m;
const COMPONENT = /^\s*:{2,}[a-z]/m;
const HEADING = /^\s{0,3}#{1,6} [^\n]*$/;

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

// Only a paragraph or a heading is surely one block of the parsed text, and a line that introduces what follows says nothing on its own.
const leadOf = (chunks: string[], enough: number): number => {
  let chars = 0;
  let count = 0;
  for (const chunk of chunks) {
    if (chars >= enough || !(isPlain(chunk) || HEADING.test(chunk))) break;
    chars += chunk.length;
    count += 1;
  }
  while (count > 1 && (chunks[count - 1]?.endsWith(":") || HEADING.test(chunks[count - 1] ?? ""))) count -= 1;
  return count;
};

const wholeOf = (text: string): Bubble => {
  const chunks = chunksOf(text);
  const lead = text.length > LONG_CHARS && !COMPONENT.test(text) ? leadOf(chunks, LEAD_CHARS) : 0;
  return { text, isRich: !chunks.every(isPlain), ...(lead && lead < chunks.length ? { shown: lead } : {}) };
};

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

/** How many blocks of a long post show before the rest is asked for, or nothing for one that is short. */
const startOf = (text: string): number | undefined => {
  const lines = text.split("\n").filter((line) => line.trim()).length;
  if (COMPONENT.test(text) || (text.length <= POST.chars && lines <= POST.lines)) return undefined;
  return Math.max(leadOf(chunksOf(text), START_CHARS), 1);
};

export const Bubbles = { of, ofTurn, startOf };
