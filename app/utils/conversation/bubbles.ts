export interface Bubble {
  text: string;
  isRich: boolean;
  /** How many blocks show before the rest is asked for. */
  shown?: number;
}

const APART = 5;
const SHORT_CHARS = 320;
const LEAD_CHARS = 360;
const LONG_CHARS = 900;

const FENCE = /^\s{0,3}(?:```|~~~)/;
const RICH =
  /^\s{0,3}(?:[-*+] |\d+[.)] |#{1,6} |>|\||:{2,}|<|!\[|\[[^\]]+\]:|(?:-{3,}|\*{3,}|_{3,})\s*$)|^\s{4,}\S|^\s*\|.*\|\s*$/m;
const COMPONENT = /^\s*:{2,}[a-z]/m;
const OPENS = /^\s*:{2,}[a-z]/;
const CLOSES = /^\s*:{2,}\s*$/;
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
const leadOf = (chunks: string[]): number => {
  let chars = 0;
  let count = 0;
  for (const chunk of chunks) {
    if (chars >= LEAD_CHARS || !(isPlain(chunk) || HEADING.test(chunk))) break;
    chars += chunk.length;
    count += 1;
  }
  while (count > 1 && (chunks[count - 1]?.endsWith(":") || HEADING.test(chunks[count - 1] ?? ""))) count -= 1;
  return count;
};

/** A message as far as it is written, up to a card whose last line is still to come, which would show as its source. */
const soFar = (text: string): string => {
  const lines = text.split("\n");
  const open: number[] = [];
  let isFenced = false;
  for (const [at, line] of lines.entries()) {
    if (FENCE.test(line)) isFenced = !isFenced;
    if (isFenced) continue;
    if (OPENS.test(line) || (!open.length && at === lines.length - 1 && CLOSES.test(line))) open.push(at);
    else if (CLOSES.test(line)) open.pop();
  }
  return lines.slice(0, open[0]).join("\n");
};

/** An answer as the messages it reads as: short paragraphs one by one, anything richer in one piece. */
const of = (text: string): Bubble[] => {
  const chunks = chunksOf(text);
  const arePlain = chunks.every(isPlain);
  if (arePlain && chunks.length <= APART && chunks.every((chunk) => chunk.length <= SHORT_CHARS))
    return chunks.map((chunk) => ({ text: chunk, isRich: false }));
  const lead = text.length > LONG_CHARS && !COMPONENT.test(text) ? leadOf(chunks) : 0;
  return [{ text, isRich: !arePlain, ...(lead && lead < chunks.length ? { shown: lead } : {}) }];
};

export const Bubbles = { of, soFar };
