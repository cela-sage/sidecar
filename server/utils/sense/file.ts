import { join, sep } from "node:path";
import { isInside } from "../../../lib/file.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { CodeSenseAsk } from "../../../shared/types/code.ts";
import { CodeWords, type CodeWord } from "../../../shared/utils/code.ts";
import { GitPlace } from "../git/place.ts";

/** A file as the editor holds it, in the checkout at `root`. */
export interface SenseFile {
  path: string;
  root: string;
  text: string;
}

export interface SenseSpot extends CodeWord {
  column: number;
  line: number;
  row: string;
}

const of = async ({ path: name, text, tree }: CodeSenseAsk): Promise<SenseFile> => {
  const root = (await GitPlace.at(tree))?.root ?? tree;
  const path = join(root, name);
  if (!isInside(root, path)) throw new Refusal("That file is outside this folder.");
  return { path, root, text };
};

const spotOf = ({ text }: SenseFile, { column, line }: { column: number; line: number }): SenseSpot | undefined => {
  const row = text.split("\n")[line - 1] ?? "";
  const word = CodeWords.at(row, column);
  return word && { ...word, column, line, row };
};

/** True of a file that a setup or an install wrote, such as Nuxt's list of auto-imports, and nobody works in. */
const isMade = (root: string, path: string): boolean =>
  !isInside(root, path) ||
  path
    .slice(root.length)
    .split(sep)
    .some((part) => part.startsWith(".") || part === "node_modules");

export const SenseFiles = { isMade, of, spotOf };
