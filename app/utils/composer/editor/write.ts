import type { Mark, Node as ProseNode } from "@tiptap/pm/model";
import { saidBy } from "./flat.ts";

interface Run {
  marks: Mark[];
  text: string;
}

const SIGNS: Partial<Record<string, string>> = { bold: "**", italic: "*", strike: "~~" };
const TICKS = /`+/g;

const isIn = (mark: Mark, marks: readonly Mark[]): boolean => marks.some((one) => one.eq(mark));

// A star beside a space stresses nothing, so a mark's outer spaces are written outside it.
const trimmed = (runs: Run[]): Run[] =>
  runs.flatMap(({ marks, text }, at) => {
    const [, before = "", word = "", after = ""] = /^(\s*)(.*?)(\s*)$/s.exec(text) ?? [];
    const shared = (side: number): Mark[] => marks.filter((mark) => isIn(mark, runs[at + side]?.marks ?? []));
    if (!word) return [{ marks: shared(-1).filter((mark) => isIn(mark, shared(1))), text }];
    return [
      { marks: shared(-1), text: before },
      { marks, text: word },
      { marks: shared(1), text: after },
    ].filter((one) => one.text);
  });

const lengthOf = (mark: Mark, runs: Run[]): number => {
  const end = runs.findIndex(({ marks }) => !isIn(mark, marks));
  return end < 0 ? runs.length : end;
};

const codeOf = (text: string): string => {
  const longest = Math.max(0, ...[...text.matchAll(TICKS)].map(([ticks]) => ticks.length));
  const fence = "`".repeat(longest + 1);
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
};

const wrapped = (mark: Mark, inside: string): string => {
  if (mark.type.name !== "link") return `${SIGNS[mark.type.name] ?? ""}${inside}${SIGNS[mark.type.name] ?? ""}`;
  const href = String(mark.attrs.href ?? "");
  return !href || href === inside ? inside : `[${inside}](${href})`;
};

const marked = (runs: Run[]): string => {
  const [first, ...rest] = runs;
  if (!first) return "";
  const [outer] = first.marks.toSorted((a, b) => lengthOf(b, runs) - lengthOf(a, runs));
  if (!outer) return `${first.text}${marked(rest)}`;
  const length = lengthOf(outer, runs);
  const inside = runs
    .slice(0, length)
    .map(({ marks, text }) => ({ marks: marks.filter((one) => !one.eq(outer)), text }));
  return `${wrapped(outer, marked(inside))}${marked(runs.slice(length))}`;
};

const runsOf = (node: ProseNode): Run[] =>
  node.children.map((child) => {
    const text = saidBy(child);
    const isCode = child.marks.some(({ type }) => type.name === "code");
    return { marks: child.marks.filter(({ type }) => type.name !== "code"), text: isCode ? codeOf(text) : text };
  });

// A list right inside an item stands on the item's own line, because an item may not open on an empty one.
const itemOf = ({ children }: ProseNode): string[] => {
  const [first, ...rest] = children;
  return blocksOf(first?.content.size || !rest.length ? children : rest);
};

const listOf = (list: ProseNode): string[] => {
  const start = Number(list.attrs.start ?? 1);
  return list.children
    .map(itemOf)
    .filter((lines) => lines.some((line) => line.trim()))
    .flatMap((lines, at) => {
      const sign = list.type.name === "orderedList" ? `${start + at}. ` : "- ";
      return lines.map((line, nth) => `${nth ? " ".repeat(sign.length) : sign}${line}`);
    });
};

const quoteOf = (quote: ProseNode): string[] => blocksOf(quote.children).map((line) => `> ${line}`.trimEnd());

const fenceOf = ({ attrs, textContent }: ProseNode): string[] => {
  const longest = Math.max(2, ...[...textContent.matchAll(TICKS)].map(([ticks]) => ticks.length));
  const fence = "`".repeat(longest + 1);
  return [`${fence}${attrs.language ?? ""}`, ...textContent.split("\n"), fence];
};

const WRITERS: Partial<Record<string, (node: ProseNode) => string[]>> = {
  blockquote: quoteOf,
  bulletList: listOf,
  codeBlock: fenceOf,
  orderedList: listOf,
};

const LOOSE = new Set(["blockquote", "bulletList", "orderedList"]);

// Markdown takes a line right under a list or a quote for more of it, so an empty line ends one.
const parts = (above: ProseNode | undefined, node: ProseNode): boolean => {
  if (!above || !node.textContent) return false;
  if (LOOSE.has(above.type.name)) return node.type.name === "paragraph";
  return node.type.name === "orderedList" && Number(node.attrs.start ?? 1) > 1 && !!above.textContent;
};

const blocksOf = (nodes: readonly ProseNode[]): string[] =>
  nodes.flatMap((node, at) => {
    const lines = WRITERS[node.type.name]?.(node) ?? [marked(trimmed(runsOf(node)))];
    return parts(nodes[at - 1], node) ? ["", ...lines] : lines;
  });

/** The markdown of what stands in the prompt, a line for each of its lines. */
export const writePrompt = (lines: readonly ProseNode[]): string => blocksOf(lines).join("\n");
