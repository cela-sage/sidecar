import { createMarkdownExit, type Token } from "markdown-exit";
import { oneLine } from "./text.ts";

const markdown = createMarkdownExit({ html: false });

const isBreak = ({ type }: Token): boolean => type === "softbreak" || type === "hardbreak";

const wordsOf = ({ type, content, children }: Token): string => {
  if (type === "inline") return (children ?? []).map((one) => (isBreak(one) ? " " : one.content)).join("");
  return type === "fence" || type === "code_block" ? content : "";
};

const of = (text: string): string => oneLine(markdown.parse(text, {}).map(wordsOf).join(" "));

export const Plain = { of };
