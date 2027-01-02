import { Git } from "../../../../lib/git.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { CodeOutcome } from "../../../../shared/types/code.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { plural } from "../../../../shared/utils/text.ts";
import { CodeRefs, type CodeThere } from "../refs.ts";
import { CodeStandings } from "../standing.ts";
import {
  CodeBranchPlace,
  type CodeBranchAsked,
  type CodeBranchAt,
  type CodeBranchLook,
  type CodeBranchSure,
} from "./at.ts";
import { CodeCommits } from "./commits.ts";

interface Pushing extends CodeBranchAt {
  there: CodeThere;
}

const PUSHES_MS = 5 * 60_000;

const pushingOf = async (asked: CodeBranchAsked): Promise<Pushing> => {
  const at = await CodeBranchPlace.of(asked);
  const tips = await CodeRefs.all(at.root);
  const tip = tips.find((one) => one.kind === "local" && one.name === at.branch);
  if (!tip) throw new Refusal(`There is no branch ${at.branch} anymore`);
  return { ...at, there: CodeRefs.thereOf({ mainName: at.main, tip, tips }) };
};

const toOf = ({ branch, remote }: CodeThere): string => `${remote}/${branch}`;

const lostOf = async ({ root, sha, there }: Pushing): Promise<number> =>
  there.sha ? CodeStandings.onlyThere(root, `${sha}...${there.sha}`) : 0;

const isRewritten = async ({ root, sha, there }: Pushing): Promise<boolean> =>
  !!there.sha && !(await Git.isAncestor(root, { commit: there.sha, of: sha }));

const look = async ({ key, ...asked }: CodeBranchLook): Promise<CodeOutcome> => {
  const pushing = await pushingOf(asked);
  const { root, sha, there } = pushing;
  const range = there.sha ? [`^${there.sha}`] : ["--not", "--remotes", "--not"];
  const [commits, lost, isForced] = await Promise.all([
    CodeCommits.read({ args: range, key, revs: [sha], root }),
    lostOf(pushing),
    isRewritten(pushing),
  ]);
  const from = there.sha && !isForced ? there.sha : await CodeCommits.leftMain(root, sha);
  return {
    commits,
    from,
    sha,
    to: toOf(there),
    ...filled({ isNew: !there.sha, isRewritten: isForced && !lost, lost }),
  };
};

const saidBy = (stderr: string): string =>
  stderr
    .split("\n")
    .filter((line) => line.trim() && !/^(To|hint:|error: failed to push)/.test(line))
    .join("\n")
    .trim();

/** Sends the branch to where it follows, and over what is there only after a rebase that lost nothing. */
const run = async ({ onChange, sha, ...asked }: CodeBranchSure): Promise<void> => {
  const pushing = await pushingOf(asked);
  const { base, branch, there, tree } = pushing;
  CodeBranchPlace.demandSame(pushing.sha, sha);
  const lost = await lostOf(pushing);
  if (lost)
    throw new Refusal(`${toOf(there)} has ${plural(lost, "commit")} you don't have here, so nothing was pushed`);
  const lease = (await isRewritten(pushing)) ? [`--force-with-lease=${there.branch}:${there.sha}`] : [];
  const where = ["-C", tree?.path ?? base];
  const what = `refs/heads/${branch}:refs/heads/${there.branch}`;
  const { isOk, stderr } = await Git.answer({
    args: [...where, "push", "--set-upstream", ...lease, there.remote, what],
    timeoutMs: PUSHES_MS,
  });
  onChange();
  if (!isOk) throw new Refusal(`Git didn't push it. ${saidBy(stderr)}`);
};

export const CodePushing = { look, run };
