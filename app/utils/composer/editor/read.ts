import type { JSONContent } from "@tiptap/core";
import { createMarkdownExit, type Token } from "markdown-exit";
import { keepWildcards } from "../../../../shared/utils/markdown/wildcard.ts";

type Mark = NonNullable<JSONContent["marks"]>[number];

interface Block {
  inside: Token[];
  open: Token;
}

const MARKS: Partial<Record<string, string>> = { em: "italic", s: "strike", strong: "bold" };
const LISTS: Partial<Record<string, string>> = { bullet_list_open: "bulletList", ordered_list_open: "orderedList" };

// Only what a bubble of words holds is read, so the rest stays the text it was typed as.
const blocks = createMarkdownExit({ html: false }).disable([
  "code",
  "heading",
  "hr",
  "inline",
  "lheading",
  "reference",
  "table",
]);
const words = createMarkdownExit({ html: false }).use(keepWildcards).disable(["autolink", "entity", "escape", "image"]);
words.normalizeLink = (url) => url;

const markOf = (token: Token): Mark => {
  const href = token.attrGet("href");
  return href ? { type: "link", attrs: { href } } : { type: MARKS[token.tag] ?? token.tag };
};

const textIn = (line: string): JSONContent[] => {
  const open: Mark[] = [];
  return words.parseInline(line, {}).flatMap(({ children }) =>
    (children ?? []).flatMap((token): JSONContent[] => {
      if (token.nesting === 1) open.push(markOf(token));
      if (token.nesting === -1) open.pop();
      if (token.nesting || !token.content) return [];
      const marks = token.type === "code_inline" ? [...open, { type: "code" }] : [...open];
      return [{ type: "text", text: token.content, marks }];
    }),
  );
};

const lineOf = (line: string): JSONContent => ({ type: "paragraph", content: textIn(line) });
const plainOf = (line: string): JSONContent => ({
  type: "paragraph",
  content: line ? [{ type: "text", text: line }] : [],
});

const blocksIn = (tokens: Token[]): Block[] => {
  const [first] = tokens;
  const found: Block[] = [];
  for (const token of tokens) {
    if (token.level !== first?.level) found.at(-1)?.inside.push(token);
    else if (token.nesting >= 0) found.push({ inside: [], open: token });
  }
  return found;
};

const nodesOf = ({ inside, open }: Block): JSONContent[] => {
  const { content, info, type } = open;
  const text = content.replace(/\n$/, "");
  if (type === "fence")
    return [{ type: "codeBlock", attrs: { language: info.trim() }, content: text ? [{ type: "text", text }] : [] }];
  if (type === "paragraph_open") return inside.flatMap((one) => one.content.split("\n").map(lineOf));
  const within = blocksIn(inside).flatMap(nodesOf);
  if (type === "blockquote_open") return [{ type: "blockquote", content: within.length ? within : [plainOf("")] }];
  if (type === "list_item_open") {
    const [first] = within;
    return [{ type: "listItem", content: first?.type === "paragraph" ? within : [plainOf(""), ...within] }];
  }
  const start = Number(open.attrGet("start") ?? 1);
  return [{ type: LISTS[type] ?? "bulletList", ...(start > 1 ? { attrs: { start } } : {}), content: within }];
};

const linesOf = ({ inside, open }: Block, lines: string[]): JSONContent[] => {
  const [from = 0, to = 0] = open.map ?? [];
  return open.type === "paragraph_open" ? lines.slice(from, to).map(lineOf) : nodesOf({ inside, open });
};

const endOf = ({ open }: Block, lines: string[]): number => {
  const [from = 0, to = 0] = open.map ?? [];
  if (open.type === "fence") return to;
  return from + lines.slice(from, to).findLastIndex((line) => line.trim()) + 1;
};

/** Every line of the text as a line of the prompt, with its lists, quotes and code as the bubble will draw them. */
export const readPrompt = (text: string): JSONContent => {
  const lines = text.split(/\r\n?|\n/);
  const content: JSONContent[] = [];
  let at = 0;
  let isLoose = false;
  const skipTo = (line: number): void => {
    const blank = lines.slice(at, line).map(plainOf);
    content.push(...(isLoose ? blank.slice(1) : blank));
  };
  for (const block of blocksIn(blocks.parse(lines.join("\n"), {}))) {
    skipTo(block.open.map?.[0] ?? at);
    content.push(...linesOf(block, lines));
    at = endOf(block, lines);
    isLoose = block.open.type !== "paragraph_open" && block.open.type !== "fence";
  }
  skipTo(lines.length);
  return { type: "doc", content: content.length ? content : [plainOf("")] };
};

/** The text as typed, for a command, where a star or a dash is part of it. */
export const readPlain = (text: string): JSONContent => ({ type: "doc", content: text.split("\n").map(plainOf) });
