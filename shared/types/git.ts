import type { ReviewFile } from "./review.ts";

export type GitKind = "A" | "D" | "M" | "R" | "U";

export const GitScope = ["staged", "unstaged", "untracked", "against"] as const;
export type GitScope = (typeof GitScope)[number];

export interface GitChange {
  path: string;
  kind: GitKind;
  from?: string;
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

export type GitPhase = "running" | "done" | "stopped";

export interface GitLanding extends GitPanel {
  id: string;
  phase: GitPhase;
  at: number;
  retryTip?: string;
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
  staged: GitChange[];
  unstaged: GitChange[];
  untracked: GitChange[];
  against?: GitAgainst;
  workHeads: [string, string];
  plan?: GitPlan;
  foot?: string;
  landing?: GitLanding;
}

export type GitView = { kind: "none" } | { kind: "gone"; path: string } | GitRepo;

export type GitDiff = { file: ReviewFile } | { reason: "binary" | "too-large" };
