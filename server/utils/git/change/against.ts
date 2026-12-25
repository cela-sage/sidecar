import type { GitAgainst } from "../../../../shared/types/git.ts";
import { shortSha } from "../../../../shared/utils/text.ts";
import { Exec } from "../exec.ts";
import { Parse } from "../parse.ts";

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
  const MAX_COMMITS = 100;
  const found = await Exec.ask({ args: ["-C", root, "merge-base", ref, rightRef] });
  if (!found.isOk) return undefined;
  const mergeBase = found.stdout.trim();
  const range = `${mergeBase}..${rightRef}`;
  const [log, total, names, moved] = await Promise.all([
    Exec.read(root, "log", "-z", `--max-count=${MAX_COMMITS}`, "--format=%h%x1f%s%x1f%ct", range),
    Exec.read(root, "rev-list", "--count", range),
    Exec.read(root, "diff", "--name-status", "-z", "-M", mergeBase, rightRef),
    Exec.read(root, "rev-list", "--count", `${mergeBase}..${ref}`),
  ]);
  const since = shortSha(mergeBase);
  const movedBy = Number(moved);
  return {
    commits: Parse.commits(log),
    files: Parse.nameStatus(names),
    heads: [isWorktree ? `${ref} · merge base ${since}` : `${ref} · ${since}`, `${rightName} · ${shortRight}`],
    label: `Against ${ref}`,
    mergeBase,
    scope: isWorktree
      ? `since ${since} on ${ref} · ${movedBy ? `${ref} moved ${movedBy}` : `${ref} has not moved`}`
      : `since ${since} on ${ref}`,
    total: Number(total),
  };
};

export const Against = { of };
