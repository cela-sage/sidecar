export interface Narrowed {
  in?: string;
  from?: string;
}

export interface Terms {
  text: string;
  words: string[];
  isOpen: boolean;
  narrowed: Narrowed;
}

const MAX_WORDS = 8;
const STOP = new Set(
  "a about an and are as at be been but by can did do does for from had has have how i if in into is it its me my no not of on or our so than that the their them then there these they this to was we were what when where which who why will with would you your".split(
    " ",
  ),
);

const parse = (q: string): Terms => {
  const narrowed: Narrowed = {};
  const text = q
    .replace(/(^|\s)(in|from):[#@]?(\S+)/gi, (_, lead: string, key: string, value: string) => {
      narrowed[key.toLowerCase() === "in" ? "in" : "from"] = value;
      return lead;
    })
    .replace(/(^|\s)(in|from):(?=\s|$)/gi, "$1");
  const words = text
    .split(/\s+/)
    .filter((one) => /[\p{L}\p{N}]/u.test(one))
    .slice(0, MAX_WORDS);
  return { text: text.trim(), words, isOpen: !/\s$/.test(text), narrowed };
};

const quoted = (word: string): string => `"${word.replaceAll('"', '""')}"`;

const allOf = ({ words }: Terms): string => words.map(quoted).join(" ");

const openOf = (terms: Terms): string => `${allOf(terms)}*`;

const typedOf = ({ words }: Terms): string =>
  (words.at(-1)?.toLowerCase() ?? "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .at(-1) ?? "";

const pairsOf = ({ words }: Terms): string =>
  words
    .filter((one) => !STOP.has(one.toLowerCase()))
    .flatMap((a, at, kept) => kept.slice(at + 1).map((b) => `(${quoted(a)} ${quoted(b)})`))
    .join(" OR ");

/** What the user typed, and the ways to match it: every word, the last one still open, or any two. */
export const SearchTerms = { allOf, openOf, pairsOf, parse, typedOf };
