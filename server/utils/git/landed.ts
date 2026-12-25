import { Exec } from "./exec.ts";
import { Repo } from "./repo.ts";

export interface BranchAt {
  root: string;
  branch: string;
}

// Throwaway commits that no branch ever holds, so they need no name of the user's.
const NOBODY = {
  GIT_AUTHOR_NAME: "Sidecar",
  GIT_AUTHOR_EMAIL: "sidecar@localhost",
  GIT_COMMITTER_NAME: "Sidecar",
  GIT_COMMITTER_EMAIL: "sidecar@localhost",
};

const shaOf = async (root: string, ref: string): Promise<string | undefined> => {
  const { isOk, stdout } = await Exec.ask({ args: ["-C", root, "rev-parse", "--verify", "--quiet", ref] });
  return isOk ? stdout.trim() : undefined;
};

const mainsOf = async (root: string): Promise<string[]> => {
  const name = await Repo.mainOf(root);
  if (!name) return [];
  const found = await Promise.all([`refs/remotes/origin/${name}`, `refs/heads/${name}`].map((ref) => shaOf(root, ref)));
  return found.flatMap((sha) => sha ?? []);
};

/** Where the branch and main stand, which is what a judgement holds for, and nothing once the branch is gone. */
const tipsOf = async ({ root, branch }: BranchAt): Promise<string | undefined> => {
  const own = await shaOf(root, `refs/heads/${branch}`);
  return own && [own, ...(await mainsOf(root))].join(" ");
};

// A squash merge puts none of the branch's commits on main, so all of them as one commit is what main is searched for.
const isSquashedInto = async ({ root, branch }: BranchAt, main: string): Promise<boolean> => {
  const fork = await Exec.ask({ args: ["-C", root, "merge-base", main, `refs/heads/${branch}`] });
  if (!fork.isOk) return false;
  const tree = `refs/heads/${branch}^{tree}`;
  const args = ["-C", root, "commit-tree", tree, "-p", fork.stdout.trim(), "-m", "squashed"];
  const { isOk, stdout } = await Exec.ask({ args, env: NOBODY });
  return isOk && (await Exec.read(root, "cherry", main, stdout.trim())).startsWith("-");
};

/** Whether main has everything on the branch, here or as origin was last fetched. */
const isLanded = async (asked: BranchAt): Promise<boolean> => {
  const { root, branch } = asked;
  for (const main of await mainsOf(root)) {
    if (await Exec.holds(root, "merge-base", "--is-ancestor", `refs/heads/${branch}`, main)) return true;
    if (await isSquashedInto(asked, main)) return true;
  }
  return false;
};

export const Landed = { isLanded, tipsOf };
