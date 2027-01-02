import { Git } from "../../../../lib/git.ts";
import { homePath } from "../../../../lib/file.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { CodeOutcome } from "../../../../shared/types/code.ts";
import { Landed } from "../../git/landed.ts";
import { WorktreeBook } from "../../worktree/book.ts";
import { CodeBranchPlace, type CodeBranchAt, type CodeBranchLook, type CodeBranchSure } from "./at.ts";
import { CodeCommits } from "./commits.ts";

const REMOVES_MS = 2 * 60_000;

const demandOwn = ({ base, branch, isMain, tree }: CodeBranchAt): void => {
  if (isMain) throw new Refusal(`${branch} can't be deleted, since everything else is measured from it`);
  if (tree?.path === base) throw new Refusal(`The project's own folder is on ${branch}, so it has to stay`);
  if (tree && !(WorktreeBook.isOurs(tree.path) && WorktreeBook.isHeld(tree.path)))
    throw new Refusal(`It is open in ${homePath(tree.path)}, a folder of yours, so remove that one first`);
};

/** The commits that are on no other branch, here or on a remote, and whose work isn't on main either. */
const look = async ({ key, ...asked }: CodeBranchLook): Promise<CodeOutcome> => {
  const at = await CodeBranchPlace.of(asked);
  demandOwn(at);
  const { branch, root, sha } = at;
  const isLanded = await Landed.isLanded({ branch, root });
  const others = ["--not", `--exclude=${branch}`, "--branches", "--remotes", "--tags", "--not"];
  const commits = isLanded ? [] : await CodeCommits.read({ args: others, key, revs: [sha], root });
  const oldest = commits.at(-1)?.parents[0];
  return { commits, from: oldest ?? (await CodeCommits.leftMain(root, sha)), sha };
};

/** The branch goes with its folder, and whatever was pushed stays on the remote. */
const run = async ({ onChange, sha, ...asked }: CodeBranchSure): Promise<void> => {
  const at = await CodeBranchPlace.of(asked);
  demandOwn(at);
  CodeBranchPlace.demandEmpty(at);
  const { base, branch, tree } = at;
  CodeBranchPlace.demandSame(at.sha, sha);
  const step = async (...args: string[]): Promise<void> => {
    const { isOk, stderr } = await Git.answer({ args: ["-C", base, ...args], timeoutMs: REMOVES_MS });
    if (!isOk) throw new Refusal(`Git didn't delete it. ${stderr.trim()}`);
  };
  try {
    if (tree) await step("worktree", "remove", "--force", tree.path);
    await step("branch", "-D", branch);
    if (tree) WorktreeBook.drop(tree.path);
  } finally {
    onChange();
  }
};

export const CodeRemoval = { look, run };
