export interface ShellPiece {
  text: string;
  isHidden: boolean;
}

const LANGUAGES = new Set(["sh", "bash", "zsh", "shell"]);
const INVISIBLE = /[\p{Cc}\p{Cf}]/u;
const BANG = /^\s*!\s?/;

// ![Title] opens a mention of a ticket, which no command line starts with.
const isBang = (text: string): boolean => /^\s*!(?!\[)/.test(text);

const isShell = (language: string | undefined, text: string): boolean =>
  LANGUAGES.has((language ?? "").toLowerCase()) || isBang(text);

// A ! opening a tagged script's later line is shell negation, so only a block that opens on one has its marks dropped.
const commandOf = (text: string): string =>
  (isBang(text)
    ? text
        .split("\n")
        .map((line) => line.replace(BANG, ""))
        .join("\n")
    : text
  ).trim();

const bangOf = (text: string): string | undefined => (isBang(text) && commandOf(text)) || undefined;

const isHidden = (char: string): boolean => char !== "\n" && char !== "\t" && INVISIBLE.test(char);

const holdsHidden = (text: string): boolean => [...text].some(isHidden);

const piecesOf = (line: string): ShellPiece[] => {
  const out: ShellPiece[] = [];
  for (const char of line) {
    const code = `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;
    if (isHidden(char)) out.push({ text: code, isHidden: true });
    else if (out.at(-1)?.isHidden === false)
      out[out.length - 1] = { text: `${out.at(-1)?.text}${char}`, isHidden: false };
    else out.push({ text: char, isHidden: false });
  }
  return out;
};

export const ShellBlock = { bangOf, commandOf, holdsHidden, isBang, isShell, piecesOf };
