import { isAbsolute, resolve } from "node:path";
import { uniq } from "es-toolkit";

const REMOVERS = new Set(["rm", "unlink"]);
const WORD = /(?:[^\s"'\\]|\\[\s\S]|\\$|"[^"]*(?:"|$)|'[^']*(?:'|$))+/g;
const QUOTED = /"([^"]*)(?:"|$)|'([^']*)(?:'|$)|\\([\s\S])/g;

// Quoting has to survive so a path with a space in it stays one word.
const shellWords = (segment: string): string[] =>
  [...segment.matchAll(WORD)].map(([word]) =>
    word.replace(QUOTED, (_, double = "", single = "", escaped = "") => `${double}${single}${escaped}`),
  );

const isPlainPath = (word: string): boolean => !!word && !word.startsWith("-") && !/[*?$`~[\]{}]/.test(word);

// No delete tool exists, so this reads commands. Narrow on purpose: a `find -delete` is not claimed.
export const removedPaths = (command: string, cwd?: string): string[] =>
  uniq(
    command.split(/\n|;|&&|\|\||\||&/).flatMap((segment) => {
      const words = shellWords(segment);
      if (words[0] === "sudo") words.shift();
      if (words[0] === "git") words.shift();
      const [remover = "", ...paths] = words;
      if (!REMOVERS.has(remover)) return [];
      return paths.filter(isPlainPath).flatMap((path) => {
        if (isAbsolute(path)) return path;
        return cwd ? resolve(cwd, path) : [];
      });
    }),
  );
