import { createMarkdownExit, type Token } from "markdown-exit";
import { keepWildcards } from "./markdown/wildcard.ts";
import { oneLine } from "./text.ts";

const COMMAND = /\S\s+\S/u;

const markdown = createMarkdownExit({ html: false }).use(keepWildcards);

const isBreak = ({ type }: Token): boolean => type === "softbreak" || type === "hardbreak";
const isCode = ({ type }: Token): boolean => type === "fence" || type === "code_block";

const wordsOf = (token: Token): string => {
  const { children, content, type } = token;
  if (type === "inline") return (children ?? []).map((one) => (isBreak(one) ? " " : one.content)).join("");
  return isCode(token) ? content : "";
};

const joined = (tokens: Token[]): string => oneLine(tokens.map(wordsOf).join(" "));

// The line that opens or closes a card, whose words read on their own.
const CARD_MARK = /^[ \t]*:{2,}[\w-]*(?:\{[^\n]*\})?[ \t]*$/gm;

// An agent written with its key, which a chat draws as a tag, and a plain line says by name.
const AGENT = /(?<![\w@])@([^@()\n]{1,120}?) \([0-9a-f]{8}\)/g;

const of = (text: string): string => joined(markdown.parse(text.replace(CARD_MARK, "").replace(AGENT, "$1"), {}));

/** The words without the blocks of code between them. */
const prose = (text: string): string => joined(markdown.parse(text, {}).filter((one) => !isCode(one)));

/** One line can't stand in for it: it has several blocks, or a command to read. */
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

export const Plain = { isShaped, of, prose };
