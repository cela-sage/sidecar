import type { ReviewFile } from "./review.ts";

export type GitKind = "A" | "D" | "M" | "R" | "U";

export const GitScope = ["work", "against"] as const;
export type GitScope = (typeof GitScope)[number];

export interface GitChange {
  path: string;
  kind: GitKind;
  from?: string;
}

export type GitBox = "on" | "off" | "mix";

export interface GitWorkChange extends GitChange {
  box: GitBox;
}

export interface GitRows {
  old: number[];
  new: number[];
}

export interface GitFilePick {
  stamp: string;
  staged: GitRows;
  isWhole: boolean;
  hunkCommand: string;
}

export interface GitTurnFile extends GitChange {
  box: GitBox;
  rows?: GitRows;
}

export interface GitTurnGroup {
  turn: number;
  label: string;
  box: GitBox;
  files: GitTurnFile[];
}

export interface GitLast {
  sha: string;
  short: string;
  subject: string;
  body: string;
  remotes: string[];
}

export interface GitRolled {
  id: string;
  label: string;
}

export interface GitCommit {
  sha: string;
  subject: string;
  at: number;
}

export interface GitAgainst {
  label: string;
  mergeBase: string;
  scope: string;
  heads: [string, string];
  commits: GitCommit[];
  total: number;
  files: GitChange[];
}

export interface GitFact {
  k: string;
  v: string;
  isMuted?: boolean;
}

export type GitMark = "todo" | "skip" | "run" | "done" | "bad";

export interface GitStep {
  label: string;
  sub: string;
  command: string;
  mark: GitMark;
  answer?: string;
  refusal?: string;
  isLive?: boolean;
}

export interface GitPanel {
  title: string;
  meta: string;
  intro?: string;
  note?: string;
  isBad?: boolean;
  steps: GitStep[];
}

export interface GitPlan {
  label: string;
  tip: string;
  isOff?: boolean;
  armedLabel?: string;
  panel: GitPanel;
}

export interface GitPushOpen {
  kind: "open";
  armedLabel?: string;
  panel: GitPanel;
}

export interface GitPushBlock {
  kind: "blocked";
  label: string;
  why: string;
  panel: GitPanel;
}

export type GitCommitPush = GitPushOpen | GitPushBlock;

export type GitPhase = "running" | "done" | "stopped";

export interface GitLanding extends GitPanel {
  id: string;
  phase: GitPhase;
  at: number;
  retryTip?: string;
  undoLabel?: string;
  undoKind?: "commit" | "rollback";
  undoTip?: string;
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
  foot?: string;
  landing?: GitLanding;
}

export type GitView = { kind: "none" } | { kind: "gone"; path: string } | GitRepo;

export type GitDiff = (
  | { file: ReviewFile; pick?: GitFilePick }
  | { reason: "binary" | "too-large" }
) & { restoreCommand?: string };
