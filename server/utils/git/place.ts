import { dirname } from "node:path";
import { isDir } from "../../../lib/file.ts";
import { Exec } from "./exec.ts";
import { filled } from "../../../shared/utils/filled.ts";

export interface GitPlaceAt {
  root: string;
  /** The checkout a worktree was cut from, and the checkout itself anywhere else. */
  base: string;
  /** The git folder of this checkout alone, whose HEAD names the branch. */
  own: string;
  /** Where the asked folder sits under the root, empty at the root and with its slash below it. */
  prefix: string;
  isWorktree: boolean;
  branch?: string;
}

const ask = async (dir: string, ...args: string[]): Promise<string | undefined> => {
  const { isOk, stdout } = await Exec.ask({ args: ["-C", dir, ...args] });
  return isOk ? stdout.replace(/\n$/, "") : undefined;
};

// A file about to be written can name folders that do not exist yet, and git answers only from one that does.
const standing = (dir: string): string => (isDir(dir) || dirname(dir) === dir ? dir : standing(dirname(dir)));

// A linked worktree keeps its own git dir apart from the repo's common one, which is how the base checkout tells itself apart.
const at = async (dir: string): Promise<GitPlaceAt | undefined> => {
  const from = standing(dir);
  const [read, branch] = await Promise.all([
    ask(
      from,
      "rev-parse",
      "--path-format=absolute",
      "--show-toplevel",
      "--git-dir",
      "--git-common-dir",
      "--show-prefix",
    ),
    ask(from, "symbolic-ref", "--quiet", "--short", "HEAD"),
  ]);
  const [root, own, common, prefix = ""] = read?.split("\n") ?? [];
  if (!root || !own || !common) return undefined;
  return { root, base: dirname(common), own, prefix, isWorktree: own !== common, ...filled({ branch }) };
};

export const GitPlace = { at };
