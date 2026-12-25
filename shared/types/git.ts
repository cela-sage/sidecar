import type { AgentFace } from "./conversation/status.ts";
import type { ReviewFile } from "./review.ts";
import type { Role } from "./workstream/state.ts";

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

export interface GitPerson {
  key: string;
  cwd: string;
  isOnline: boolean;
  name?: string;
  face?: AgentFace;
  isAgent: boolean;
  role?: Role;
}

export interface GitCrew {
  me: string;
  people: GitPerson[];
}

export interface GitStander extends GitPerson {
  tip: string;
}

export interface GitStanding {
  lead: string;
  count: number;
  people: GitStander[];
}

export interface GitPanelStand {
  text: string;
  people: GitStander[];
}

export interface GitPanel {
  title: string;
  meta: string;
  intro?: string;
  note?: string;
  isBad?: boolean;
  stand?: GitPanelStand;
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

export interface GitLogFilter {
  branch?: string;
  author?: string;
  path?: string;
  text?: string;
  skip?: number;
}

export interface GitLogRef {
  name: string;
  isHead?: boolean;
}

export interface GitMaker {
  key: string;
  turn: number;
  name?: string;
  face?: AgentFace;
  isAgent: boolean;
  role?: Role;
}

export interface GitLogRow {
  sha: string;
  short: string;
  parents: string[];
  author: string;
  at: number;
  subject: string;
  refs: GitLogRef[];
  isLocal: boolean;
  maker?: GitMaker;
}

export interface GitLogPage {
  rows: GitLogRow[];
  hasMore: boolean;
}

export interface GitCommitCard {
  sha: string;
  short: string;
  subject: string;
  body: string;
  author: string;
  at: number;
  branches: string[];
  isLocal: boolean;
  parent: string;
  files: GitChange[];
}

export interface GitBlameLine {
  sha: string;
  short: string;
  author: string;
  at: number;
  subject: string;
  isUncommitted?: boolean;
}

export interface GitBranchHolder {
  tip: string;
  person?: GitPerson;
}

export interface GitBranchRow {
  name: string;
  meta: string;
  isCurrent: boolean;
  isRemote: boolean;
  holder?: GitBranchHolder;
}

export interface GitBranchList {
  local: GitBranchRow[];
  remote: GitBranchRow[];
}

export interface GitCompare extends GitAgainst {
  left: string;
  right: string;
  rightSha: string;
}

export interface GitTreeRemoval {
  canRemove: boolean;
  tip: string;
  panel?: GitPanel;
}

export interface GitTreeRow {
  path: string;
  shown: string;
  sub: string;
  branch: string;
  isHere: boolean;
  isLanded: boolean;
  state: string;
  changes: string;
  person?: GitPerson;
  removal?: GitTreeRemoval;
}

export interface GitTreeDetail {
  path: string;
  commits: GitCommit[];
  total: number;
  changes: GitChange[];
}

export type GitView = { kind: "none" } | { kind: "gone"; path: string } | GitRepo;

export type GitDiff = ({ file: ReviewFile; pick?: GitFilePick } | { reason: "binary" | "too-large" }) & {
  restoreCommand?: string;
};
