const FENCE = /^\s{0,3}(?:```|~~~)/;
const CARD_OPENS = /^\s*:{2,}[a-z]/;
const CARD_CLOSES = /^\s*:{2,}\s*$/;
const ROW = /^\s*\|/;
const RULE = /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/;
const MARKER = /^\s*[-=*+#>|`]+\s*$/;
const HALF_LINK = /!?\[([^[\]]*)(?:\](?:\([^()\s]*)?)?$/;
const HALF_BOLD = /(^|[^*])\*$/;
const CODE = /`[^`]*`/g;

const beforeCard = (lines: string[]): string[] => {
  const open: number[] = [];
  let isFenced = false;
  for (const [at, line] of lines.entries()) {
    if (FENCE.test(line)) isFenced = !isFenced;
    if (isFenced) continue;
    if (CARD_OPENS.test(line) || (!open.length && at === lines.length - 1 && CARD_CLOSES.test(line))) open.push(at);
    else if (CARD_CLOSES.test(line)) open.pop();
  }
  return lines.slice(0, open[0]);
};

const cellsOf = (row: string): number => row.split("|").length;

const beforeTable = (lines: string[]): string[] => {
  const start = lines.findLastIndex((line) => !ROW.test(line)) + 1;
  const [head, rule = ""] = lines.slice(start);
  if (!head || lines.length - start > 2) return lines;
  return RULE.test(rule) && cellsOf(rule) === cellsOf(head) ? lines : lines.slice(0, start);
};

const closed = (line: string, mark: "`" | "**"): string => {
  const marks = (mark === "**" ? line.replace(CODE, "") : line).split(mark).length - 1;
  if (marks % 2 === 0) return line;
  return line.endsWith(mark) ? line.slice(0, -mark.length) : `${line.trimEnd()}${mark}`;
};

const lineSoFar = (line: string): string => {
  const coded = closed(line, "`");
  return closed(coded === line ? line.replace(HALF_LINK, "$1").replace(HALF_BOLD, "$1") : coded, "**");
};

const soFar = (text: string): string => {
  const lines = beforeCard(text.split("\n"));
  if (lines.filter((line) => FENCE.test(line)).length % 2) return lines.join("\n");
  const whole = beforeTable(lines);
  const last = whole.at(-1);
  if (!last || MARKER.test(last)) return whole.slice(0, -1).join("\n");
  return [...whole.slice(0, -1), lineSoFar(last)].join("\n");
};

export const Written = { soFar };
