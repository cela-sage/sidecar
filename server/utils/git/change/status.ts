import { normalize } from "node:path";
import { Parse, type GitStatus, type GitTreeRef } from "../parse.ts";
import { Git } from "../../../../lib/git.ts";

const treesOf = async (dir: string): Promise<GitTreeRef[]> =>
  Parse.worktrees(await Git.read(dir, "worktree", "list", "--porcelain"));

const inside = (dir: string, trees: GitTreeRef[]): string[] =>
  trees.filter((one) => one.path.startsWith(`${dir}/`)).map((one) => one.path.slice(dir.length + 1));

const touchesTree = (path: string, nested: string[]): boolean => {
  const clean = normalize(path).replace(/\/+$/, "");
  return nested.some((one) => clean === one || clean.startsWith(`${one}/`) || one.startsWith(`${clean}/`));
};

export interface StatusWorkOptions {
  raw: string;
  dir: string;
  trees: GitTreeRef[];
}

const work = ({ raw, dir, trees }: StatusWorkOptions): GitStatus => {
  const status = Parse.status(raw);
  const nested = inside(dir, trees);
  return { ...status, work: status.work.filter((one) => !touchesTree(one.path, nested)) };
};

const plain = async (dir: string, trees: GitTreeRef[]): Promise<string> => {
  const UNTRACKED = "?? ";
  const raw = await Git.read(dir, "-c", "core.quotepath=off", "status", "--porcelain", "--untracked-files=all");
  const nested = inside(dir, trees);
  return raw
    .split("\n")
    .filter(
      (line) => !line.startsWith(UNTRACKED) || !touchesTree(line.slice(UNTRACKED.length).replace(/^"|"$/g, ""), nested),
    )
    .join("\n")
    .trimEnd();
};

const holdsTree = async (dir: string, paths: (string | undefined)[]): Promise<boolean> => {
  const nested = inside(dir, await treesOf(dir));
  return paths.some((one) => !!one && touchesTree(one, nested));
};

const changesIn = (text: string): number => text.split("\n").filter(Boolean).length;

export const Status = { changesIn, holdsTree, plain, treesOf, work };
