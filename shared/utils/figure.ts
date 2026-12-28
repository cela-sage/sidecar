import { maxBy } from "es-toolkit";

export interface ChartRow {
  label: string;
  value: number;
  words: string;
}

export type ChartLook = "bars" | "columns" | "line";

export interface ChartOf {
  as?: "bars" | "line";
  main?: string;
  text: string;
}

export interface ChartRead {
  look: ChartLook;
  main?: ChartRow;
  rows: ChartRow[];
  top: number;
}

const ITEM = /^\s*[-*]\s+(.+?)\s*$/;
const ROW = /^(.+):\s*(([^\d\s-]{0,3})(\d[\d,]*(?:\.\d+)?)\s*(\S.*)?)$/;
const MOST = { bars: 12, columnLabel: 7, rows: 60 };

const linesOf = (text: string): string[] => text.split("\n").filter((line) => line.trim());

const itemsOf = (text: string): string[] | undefined => {
  const items = linesOf(text).map((line) => ITEM.exec(line)?.[1]);
  return items.every((item) => !!item) ? items.flatMap((item) => item ?? []) : undefined;
};

const rowOf = (item: string): ChartRow | undefined => {
  const [, label, words, , digits] = ROW.exec(item) ?? [];
  return label && words && digits ? { label, value: Number(digits.replaceAll(",", "")), words } : undefined;
};

const lookOf = (rows: ChartRow[], as?: ChartOf["as"]): ChartLook => {
  if (as === "line" || (!as && rows.length > MOST.bars)) return "line";
  return rows.length <= MOST.bars && rows.every(({ label }) => label.length <= MOST.columnLabel) ? "columns" : "bars";
};

const chart = ({ as, main, text }: ChartOf): ChartRead | undefined => {
  const read = itemsOf(text)?.map(rowOf) ?? [];
  const rows = read.flatMap((row) => row ?? []);
  if (rows.length < 2 || rows.length < read.length || rows.length > MOST.rows) return undefined;
  const marked = rows.find(({ label }) => label === main);
  if (main && !marked) return undefined;
  const top = maxBy(rows, ({ value }) => value)?.value ?? 0;
  return { look: lookOf(rows, as), rows, top: top || 1, ...(marked ? { main: marked } : {}) };
};

export const Figures = { chart, itemsOf };
