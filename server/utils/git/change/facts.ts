import { Git } from "../../../../lib/git.ts";
import type { GitAgainst } from "../../../../shared/types/git/branch.ts";
import { shortSha } from "../../../../shared/utils/text.ts";
import type { GitStatus } from "../parse.ts";

export interface GitWorktreeFacts {
  seat: "worktree";
  root: string;
  base: string;
  main: string;
  ref: string;
  shortHead: string;
  isDetached: boolean;
  commits: number;
  uncommitted: number;
  remote?: string;
  baseBranch: string;
  mainIsAncestor: boolean;
  mainLead: number;
  originIsAncestor: boolean;
  originHasHead: boolean;
  originLead: number;
  changesLockfile: boolean;
  hasPrePush: boolean;
}

export interface GitMainFacts {
  seat: "main";
  base: string;
  main: string;
  commits: number;
  remote: string;
  hasPrePush: boolean;
}

export interface GitBranchFacts {
  seat: "branch";
  base: string;
  main: string;
  commits: number;
  remote: string;
  upstream?: string;
  hasPrePush: boolean;
}

export type GitPlanFacts = GitWorktreeFacts | GitMainFacts | GitBranchFacts;

interface FactsOptions {
  root: string;
  status: GitStatus;
  main?: string;
  remote?: string;
  hasPrePush: boolean;
}

interface WorktreeOptions extends FactsOptions {
  base: string;
  main: string;
  against?: GitAgainst;
}

const LOCKFILE = "pnpm-lock.yaml";

const ofWorktree = async (options: WorktreeOptions): Promise<GitWorktreeFacts> => {
  const { against, base, hasPrePush, main, remote, root, status } = options;
  const origin = `origin/${main}`;
  const hasOrigin = !!remote && (await Git.shaOf(root, `refs/remotes/${origin}`));
  const [baseBranch, mainIsAncestor, originIsAncestor, originHasHead, mainLead, originLead] = await Promise.all([
    Git.branchOf(base),
    Git.isAncestor(root, { commit: main, of: "HEAD" }),
    hasOrigin ? Git.isAncestor(root, { commit: origin, of: "HEAD" }) : true,
    hasOrigin ? Git.isAncestor(root, { commit: "HEAD", of: origin }) : false,
    Git.count(root, `HEAD..${main}`).catch(() => 0),
    hasOrigin ? Git.count(root, `HEAD..${origin}`).catch(() => 0) : 0,
  ]);
  return {
    seat: "worktree",
    base,
    baseBranch,
    changesLockfile: !!against?.files.some((one) => one.path === LOCKFILE),
    commits: against?.total ?? 0,
    hasPrePush,
    isDetached: !status.branch,
    main,
    mainIsAncestor,
    mainLead,
    originHasHead,
    originIsAncestor,
    originLead,
    ref: status.branch ?? status.sha ?? "HEAD",
    remote,
    root,
    shortHead: shortSha(status.sha ?? ""),
    uncommitted: status.work.length,
  };
};

/** How many commits here no branch on origin holds. */
const onlyHere = (root: string): Promise<number> => Git.count(root, "HEAD", "--not", "--remotes=origin").catch(() => 0);

const ofCheckout = async (options: FactsOptions): Promise<GitMainFacts | GitBranchFacts | undefined> => {
  const { hasPrePush, main, remote, root, status } = options;
  const { ahead = 0, branch, upstream } = status;
  if (!remote || !branch || !main) return undefined;
  const facts = { base: root, commits: upstream ? ahead : await onlyHere(root), hasPrePush, main: branch, remote };
  return upstream && branch === main ? { ...facts, seat: "main" } : { ...facts, seat: "branch", upstream };
};

/** What a push depends on, read from the checkout, its base and origin. */
export const Facts = { ofCheckout, ofWorktree, onlyHere };
