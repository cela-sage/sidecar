const AND = new Intl.ListFormat("en-GB", { type: "conjunction" });

export const andList = (names: string[]): string => AND.format(names);

const many = (noun: string): string => (/[^aeiou]y$/.test(noun) ? `${noun.slice(0, -1)}ies` : `${noun}s`);

export const plural = (count: number, noun: string): string => `${count} ${count === 1 ? noun : many(noun)}`;

const VERBS: Record<string, string> = { has: "have", is: "are", was: "were" };

export const does = (count: number, verb: string): string =>
  count === 1 ? verb : (VERBS[verb] ?? verb.replace(/(?<=ch|o)es$|s$/, ""));

export const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();

export const clip = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const WORDS = new Intl.Segmenter("en", { granularity: "word" });

/** Cut where a word starts, and inside one only where the first word alone is too long. */
export const clipWords = (text: string, max: number): string => {
  if (text.length <= max) return text;
  const at = WORDS.segment(text).containing(max - 1)?.index;
  return at ? `${text.slice(0, at).replace(/[\s.,:;]+$/, "")}…` : clip(text, max);
};

export const shortSha = (sha: string): string => sha.slice(0, 7);

export const mintId = (chars: number): string => crypto.randomUUID().replaceAll("-", "").slice(0, chars);

export const fenced = (code: string, language: string): string => {
  const longest = Math.max(0, ...[...code.matchAll(/`+/g)].map(([run]) => run.length));
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}${language}\n${code}\n${fence}`;
};

export const shorten = (text: string, max: number): string => clip(oneLine(text), max);

export const lastWithin = (lines: string[], chars: number): string[] => {
  let room = chars;
  const first = lines.findLastIndex((line) => (room -= line.length + 1) < 0);
  return lines.slice(first + 1);
};
