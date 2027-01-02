import { Git } from "../../../../lib/git.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { GitRefName } from "../../git/route.ts";
import { WorktreeBook } from "../../worktree/book.ts";
import { CodePulls } from "../pulls.ts";
import { CodeBranchPlace, type CodeBranchAct } from "./at.ts";

export interface CodeRenameAsked extends CodeBranchAct {
  name: string;
}

/** What was pushed keeps the old name, so the next push makes a branch of the new one there. */
const run = async ({ name, onChange, ...asked }: CodeRenameAsked): Promise<void> => {
  const { base, branch, isMain, main, root, tree } = await CodeBranchPlace.of(asked);
  if (name === branch) return;
  if (!GitRefName.safeParse(name).success || !(await Git.holds(root, "check-ref-format", "--branch", name)))
    throw new Refusal("Git can't take that name. Letters, numbers, - and / are fine");
  if (isMain) throw new Refusal(`${main} keeps its name, since everything else is measured from it`);
  if (await Git.hasBranch(root, name)) throw new Refusal(`There is a branch ${name} already`);
  const pull = (await CodePulls.of(root).catch(() => [])).find((one) => one.branch === branch);
  if (pull) throw new Refusal(`PR ${pull.number} is open on ${branch}, and a new name would leave it behind`);
  const { isOk, stderr } = await Git.answer({ args: ["-C", base, "branch", "-m", branch, name] });
  if (!isOk) throw new Refusal(`Git didn't rename it. ${stderr.trim()}`);
  await Git.ask(base, "branch", "--unset-upstream", name);
  const noted = tree && WorktreeBook.of(tree.path);
  if (noted) WorktreeBook.put({ ...noted, branch: name });
  onChange();
};

export const CodeRename = { run };
