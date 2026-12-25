import type { GitAgainst } from "./branch.ts";
import type { GitWorkChange } from "./change.ts";
import type { GitCommit, GitLast, GitRolled } from "./log.ts";
import type { GitStanding } from "./person.ts";
import type { GitCommitPush, GitLanding, GitPlan } from "./plan.ts";

export interface GitFact {
  k: string;
  v: string;
  isMuted?: boolean;
}

export interface GitRepo {
  kind: "repo";
  root: string;
  sha: string;
  label: string;
  isDetached: boolean;
  ahead?: string;
  aheadTip?: string;
  facts: GitFact[];
  hasRemote: boolean;
  fetchedAt?: number;
  shortHead: string;
  work: GitWorkChange[];
  tree?: string;
  hasPreCommit: boolean;
  last?: GitLast;
  recent: GitCommit[];
  against?: GitAgainst;
  plan?: GitPlan;
  commitPush?: GitCommitPush;
  rolled?: GitRolled;
  isBase: boolean;
  mainName?: string;
  upstream?: string;
  isDiverged?: boolean;
  hasUpdate?: boolean;
  canUpdate?: boolean;
  logScope: string;
  gitPrefix: string;
  treeCount: number;
  standing?: GitStanding;
  foot?: string;
  landing?: GitLanding;
}

export type GitView = { kind: "none" } | { kind: "gone"; path: string } | GitRepo;
