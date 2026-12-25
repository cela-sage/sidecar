import type { GitAgainst } from "../../../../shared/types/git/branch.ts";
import { shortSha } from "../../../../shared/utils/text.ts";
import { Parse } from "../parse.ts";
import { Git } from "../../../../lib/git.ts";
import { Logs } from "../log.ts";

export interface GitAgainstOptions {
  root: string;
  ref: string;
  rightName: string;
  shortRight: string;
  isWorktree: boolean;
  rightRef?: string;
}

const of = async ({
  isWorktree,
  ref,
  rightName,
  rightRef = "HEAD",
  root,
  shortRight,
}: GitAgainstOptions): Promise<GitAgainst | undefined> => {
  const mergeBase = await Git.forkOf(root, ref, rightRef);
  if (!mergeBase) return undefined;
  const range = `${mergeBase}..${rightRef}`;
  const [commits, total, names, movedBy] = await Promise.all([
    Logs.commitsIn(root, { range }),
    Git.count(root, range),
    Git.read(root, "diff", "--name-status", "-z", "-M", mergeBase, rightRef),
    Git.count(root, `${mergeBase}..${ref}`),
  ]);
  const since = shortSha(mergeBase);
  return {
    commits,
    files: Parse.nameStatus(names),
    heads: [isWorktree ? `${ref} · merge base ${since}` : `${ref} · ${since}`, `${rightName} · ${shortRight}`],
    label: `Against ${ref}`,
    mergeBase,
    scope: isWorktree
      ? `since ${since} on ${ref} · ${movedBy ? `${ref} moved ${movedBy}` : `${ref} has not moved`}`
      : `since ${since} on ${ref}`,
    total,
  };
};

export const Against = { of };
