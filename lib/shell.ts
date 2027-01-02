const WORD = /(?:[^\s"'\\]|\\[\s\S]|\\$|"[^"]*(?:"|$)|'[^']*(?:'|$))+/g;
const QUOTED = /"([^"]*)(?:"|$)|'([^']*)(?:'|$)|\\([\s\S])/g;

const wordsOf = (segment: string): string[] =>
  [...segment.matchAll(WORD)].map(([word]) =>
    word.replace(QUOTED, (_, double = "", single = "", escaped = "") => `${double}${single}${escaped}`),
  );

const commandsOf = (line: string): string[][] => line.split(/\n|;|&&|\|\||\||&/).map(wordsOf);

export const Shell = { commandsOf };
