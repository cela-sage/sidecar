import { Git } from "../../../../lib/git.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { liveSessions } from "../../conversation/list/index.ts";
import { isIdle } from "../../conversation/turn/idle.ts";
import { Repo } from "../../git/repo.ts";
import { CodeTrees, type CodeCheckout, type CodeCheckouts } from "../trees.ts";

export interface CodeBranchAsked {
  branch: string;
  folder: string;
}

export interface CodeBranchLook extends CodeBranchAsked {
  key: string;
}

export interface CodeBranchAct extends CodeBranchAsked {
  onChange: () => void;
}

/** `sha` is where the branch stood when the user looked at what would happen. */
export interface CodeBranchSure extends CodeBranchAct {
  sha: string;
}

/** A branch of the user's, with the checkout it is in. */
export interface CodeBranchAt extends CodeCheckouts {
  branch: string;
  main: string;
  sha: string;
  isMain: boolean;
  tree?: CodeCheckout;
}

const placesOf = async (folder: string): Promise<CodeCheckouts> => {
  const places = await CodeTrees.of(folder);
  if (!places) throw new Refusal("This folder is not a git repository");
  return places;
};

const of = async ({ branch, folder }: CodeBranchAsked): Promise<CodeBranchAt> => {
  const places = await placesOf(folder);
  const { base, root, trees } = places;
  const [main = "main", sha] = await Promise.all([Repo.mainOf(base), Git.shaOf(root, `refs/heads/${branch}`)]);
  if (!sha) throw new Refusal(`There is no branch ${branch} anymore`);
  const tree = trees.find((one) => one.branch === branch);
  return { ...places, branch, isMain: branch === main, main, sha, tree };
};

/** The agents awake in a checkout that no other checkout inside it holds. */
const insideOf = ({ tree, trees }: CodeBranchAt): LiveSession[] => {
  if (!tree) return [];
  const isIn = (cwd: string, { path }: CodeCheckout): boolean => cwd === path || cwd.startsWith(`${path}/`);
  const deeper = trees.filter((one) => one !== tree && one.path.startsWith(`${tree.path}/`));
  return liveSessions({ scope: "live" }).filter(
    ({ cwd, presence }) => presence === "online" && isIn(cwd, tree) && !deeper.some((one) => isIn(cwd, one)),
  );
};

const nameOf = ({ agent, name }: LiveSession): string => agent?.name ?? name ?? "An agent";

/** Whoever would have their files changed under their hands. */
const demandQuiet = (at: CodeBranchAt): void => {
  const working = insideOf(at).find((one) => !isIdle(one));
  if (working) throw new Refusal(`${nameOf(working)} is working in it, so wait for the turn to end`);
};

const demandEmpty = (at: CodeBranchAt): void => {
  const [inside] = insideOf(at);
  if (inside) throw new Refusal(`${nameOf(inside)} is still in it, so its folder has to stay`);
};

const demandSame = (now: string, looked: string): void => {
  if (now !== looked) throw new Refusal("Something was committed since you looked, so look again");
};

export const CodeBranchPlace = { demandEmpty, demandQuiet, demandSame, of, placesOf };
