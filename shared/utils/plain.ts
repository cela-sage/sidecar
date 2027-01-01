import { createMarkdownExit, type Token } from "markdown-exit";
import { Handles } from "./handles.ts";
import { keepWildcards } from "./markdown/wildcard.ts";
import { oneLine } from "./text.ts";

const COMMAND = /\S\s+\S/u;
const DRAWN = new Set(["html", "mermaid", "svg"]);

const markdown = createMarkdownExit({ html: false }).use(keepWildcards);

const isBreak = ({ type }: Token): boolean => type === "softbreak" || type === "hardbreak";
const isCode = ({ type }: Token): boolean => type === "fence" || type === "code_block";
const isDrawing = ({ info, type }: Token): boolean => type === "fence" && DRAWN.has(info.trim());

const wordsOf = (token: Token): string => {
  const { children, content, type } = token;
  if (type === "inline") return (children ?? []).map((one) => (isBreak(one) ? " " : one.content)).join("");
  return isCode(token) && !isDrawing(token) ? content : "";
};

const joined = (tokens: Token[]): string => oneLine(tokens.map(wordsOf).join(" "));

const CARD_MARK = /^[ \t]*:{2,}[\w-]*(?:\{[^\n]*\})?[ \t]*$/gm;
const TICK = /^([ \t]*(?:[-*+]|\d+[.)])[ \t]+)\[[ x]\][ \t]+/gim;

const of = (text: string): string =>
  joined(markdown.parse(Handles.named(text.replace(CARD_MARK, "").replace(TICK, "$1")), {}));

const prose = (text: string): string => joined(markdown.parse(text, {}).filter((one) => !isCode(one)));

/** What stands outside code, where an `@path` names a file and not an example of one. */
const besideCode = (text: string): string =>
  markdown
    .parse(text, {})
    .map(({ children }) => (children ?? []).map(({ content, type }) => (type === "text" ? content : "\n")).join(""))
    .join("\n");

const isShaped = (text: string): boolean => {
  const tokens = markdown.parse(text, {});
  const [first, ...others] = tokens.filter(({ level, nesting }) => !level && nesting >= 0);
  const inline = tokens.flatMap(({ children }) => children ?? []);
  return (
    !!others.length ||
    (!!first && first.type !== "paragraph_open") ||
    inline.some(({ content, type }) => type === "code_inline" && COMMAND.test(content))
  );
};

export const Plain = { besideCode, isShaped, of, prose };
