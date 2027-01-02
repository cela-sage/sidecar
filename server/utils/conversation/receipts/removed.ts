import { isAbsolute, resolve } from "node:path";
import { uniq } from "es-toolkit";
import { Shell } from "../../../../lib/shell.ts";

const REMOVERS = new Set(["rm", "unlink"]);
const isPlainPath = (word: string): boolean => !!word && !word.startsWith("-") && !/[*?$`~[\]{}]/.test(word);

// No delete tool exists, so this reads commands. Narrow on purpose: a `find -delete` is not claimed.
export const removedPaths = (command: string, cwd?: string): string[] =>
  uniq(
    Shell.commandsOf(command).flatMap((words) => {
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
