import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Git } from "../../../../lib/git.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { andList } from "../../../../shared/utils/text.ts";
import { Landed } from "../../git/landed.ts";
import { CodeBranchPlace, type CodeBranchAct, type CodeBranchAt } from "./at.ts";

const FETCH_MS = 60_000;
const REBASE_MS = 3 * 60_000;

/** The newer of main here and on origin, and origin's where each has commits the other lacks. */
const newestMain = async (root: string): Promise<string> => {
  const [origin, own] = await Landed.mainsOf(root);
  if (!origin) throw new Refusal("This project has no main branch");
  if (!own) return origin;
  return (await Git.isAncestor(root, { commit: origin, of: own })) ? own : origin;
};

const conflictsIn = async (dir: string): Promise<string[]> =>
  (await Git.read(dir, "diff", "--name-only", "--diff-filter=U", "-z")).split("\0").filter(Boolean);

interface Move {
  at: CodeBranchAt;
  dir: string;
  onto: string;
}

const move = async ({ at: { branch, main }, dir, onto }: Move): Promise<void> => {
  const { isOk, stderr } = await Git.answer({
    args: ["-C", dir, "rebase", "--no-autostash", onto],
    timeoutMs: REBASE_MS,
  });
  if (isOk) return;
  const files = await conflictsIn(dir);
  await Git.ask(dir, "rebase", "--abort");
  if (files.length) throw new Refusal(`${branch} and ${main} both changed ${andList(files)}, so nothing moved`);
  throw new Refusal(`Git didn't rebase it. ${stderr.trim()}`);
};

// Git rebases only what is checked out, so a branch in no folder gets one for as long as that takes.
const inPassing = async (at: CodeBranchAt, onto: string): Promise<void> => {
  const { base, branch } = at;
  const dir = join(mkdtempSync(join(tmpdir(), "sidecar-rebase-")), "tree");
  await Git.read(base, "worktree", "add", dir, branch);
  try {
    await move({ at, dir, onto });
  } finally {
    await Git.ask(base, "worktree", "remove", "--force", dir);
  }
};

const run = async ({ onChange, ...asked }: CodeBranchAct): Promise<void> => {
  const at = await CodeBranchPlace.of(asked);
  const { base, branch, isMain, main, root, sha, tree } = at;
  if (isMain) throw new Refusal(`${main} is what the others are rebased on`);
  CodeBranchPlace.demandQuiet(at);
  if (tree && !(await Git.isClean(tree.path)))
    throw new Refusal(`${branch} has files that aren't committed, so commit them first`);
  await Git.answer({ args: ["-C", base, "fetch", "origin"], timeoutMs: FETCH_MS });
  const newest = await newestMain(root);
  if (await Git.isAncestor(root, { commit: newest, of: sha })) {
    onChange();
    throw new Refusal(`${branch} already has everything on ${main}`);
  }
  await (tree ? move({ at, dir: tree.path, onto: newest }) : inPassing(at, newest)).finally(onChange);
};

export const CodeRebase = { run };
