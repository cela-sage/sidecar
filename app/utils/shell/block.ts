const BANG = /^\s*!\s?/;

const isBang = (text: string): boolean => /^\s*!(?!\[)/.test(text);

const commandOf = (text: string): string =>
  text
    .split("\n")
    .map((line) => line.replace(BANG, ""))
    .join("\n")
    .trim();

const bangOf = (text: string): string | undefined => (isBang(text) && commandOf(text)) || undefined;

export const ShellBlock = { bangOf, isBang };
