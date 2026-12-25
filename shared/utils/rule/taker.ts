import { escapeRegExp } from "es-toolkit";

export interface RuleLine {
  taker?: string;
  text: string;
}

const LAST = /\s*\(([^()]+)\)\.?$/;
const LETTER = "[\\p{L}\\p{N}]";

const isNamed = (text: string, name: string): boolean => {
  const word = escapeRegExp(name);
  return new RegExp(`(?<!${LETTER})${word}(?!${LETTER})`, "u").test(text);
};

/** Who a line leaves its work to: the name in brackets at its end, else the only one its words name. */
const of = (text: string, names: string[]): string | undefined => {
  const last = LAST.exec(text)?.[1];
  if (last && names.includes(last)) return last;
  const named = names.filter((name) => isNamed(text, name));
  return named.length === 1 ? named[0] : undefined;
};

const read = (words: string, names: string[]): RuleLine => {
  const taker = of(words, names);
  if (!taker) return { text: words };
  return { taker, text: LAST.exec(words)?.[1] === taker ? words.replace(LAST, "") : words };
};

const write = ({ taker, text }: RuleLine, names: string[]): string =>
  !taker || of(text, names) === taker ? text : `${text} (${taker})`;

export const RuleTaker = { of, read, write };
