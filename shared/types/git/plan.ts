import type { GitStander } from "./person.ts";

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
