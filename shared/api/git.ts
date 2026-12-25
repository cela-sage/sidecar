import type { GitBranchList, GitCompare } from "../types/git/branch.ts";
import type { GitDiff, GitRows, GitScope, GitTurnGroup } from "../types/git/change.ts";
import type { GitBlameLine, GitCommitCard, GitLogPage } from "../types/git/log.ts";
import type { GitLanding } from "../types/git/plan.ts";
import type { GitView } from "../types/git/repo.ts";
import type { GitTreeDetail, GitTreeRow } from "../types/git/tree.ts";
import { request, route, type RequestOptions } from "./request.ts";

export interface GitMessage {
  body: string;
  subject: string;
}

export interface GitCommitAsk extends GitMessage {
  head: string;
  isAmend: boolean;
  isPush: boolean;
  tree: string;
}

export interface GitDiffAsk {
  from?: string;
  path: string;
  rev?: string;
  scope: GitScope;
  to?: string;
}

export interface GitDraftAsk {
  signal: AbortSignal;
  turn?: number;
}

export interface GitLogAsk {
  author?: string;
  branch?: string;
  path?: string;
  skip?: number;
  text?: string;
}

export interface GitRollback {
  from?: string;
  hunk?: { change: number; stamp: string };
  path: string;
}

/** Whole files, some lines of one file, or what one turn wrote. */
export type GitStage =
  | { from?: string; isOn: boolean; path: string; rows: GitRows; stamp: string }
  | { isOn: boolean; path?: string; turn?: number }
  | { isOn: boolean; paths: string[] };

interface GitCall extends RequestOptions {
  key: string;
  path?: string;
}

const ask = <T>({ key, path = "", ...options }: GitCall): Promise<T> =>
  request(`${route`/api/sessions/${key}/git`}${path}`, options);

export const git = {
  amend: (key: string): Promise<void> => ask({ key, method: "POST", path: "/amend" }),
  blame: (key: string, query: { path: string; rev?: string }): Promise<GitBlameLine[]> =>
    ask({ key, path: "/blame", query }),
  branch: (key: string, body: { from?: string; name: string }): Promise<GitLanding> =>
    ask({ body, key, method: "POST", path: "/branch" }),
  branches: (key: string): Promise<GitBranchList> => ask({ key, path: "/branches" }),
  commit: (key: string, body: GitCommitAsk): Promise<GitLanding> => ask({ body, key, method: "POST", path: "/commit" }),
  compare: (key: string, query: { left: string; right: string }): Promise<GitCompare> =>
    ask({ key, path: "/compare", query }),
  diff: (key: string, query: GitDiffAsk): Promise<GitDiff> => ask({ key, path: "/diff", query }),
  dismissLanding: (key: string): Promise<void> => ask({ key, method: "DELETE", path: "/land" }),
  draft: (key: string, { signal, turn }: GitDraftAsk): Promise<GitMessage> =>
    ask({ body: { turn }, key, method: "POST", path: "/draft", signal }),
  fetch: (key: string): Promise<void> => ask({ key, method: "POST", path: "/fetch" }),
  land: (key: string, head: string): Promise<GitLanding> => ask({ body: { head }, key, method: "POST", path: "/land" }),
  log: (key: string, query: GitLogAsk): Promise<GitLogPage> => ask({ key, path: "/log", query }),
  removeWorktree: (key: string, path: string): Promise<GitLanding> =>
    ask({ body: { path }, key, method: "DELETE", path: "/worktree" }),
  rename: (key: string, body: { name: string; to: string }): Promise<GitLanding> =>
    ask({ body, key, method: "POST", path: "/rename" }),
  rollback: (key: string, body: GitRollback): Promise<GitLanding> =>
    ask({ body, key, method: "POST", path: "/rollback" }),
  show: (key: string, sha: string): Promise<GitCommitCard> => ask({ key, path: "/show", query: { sha } }),
  stage: (key: string, body: GitStage): Promise<void> => ask({ body, key, method: "POST", path: "/stage" }),
  switch: (key: string, name: string): Promise<GitLanding> =>
    ask({ body: { name }, key, method: "POST", path: "/switch" }),
  turns: (key: string): Promise<GitTurnGroup[]> => ask({ key, path: "/turns" }),
  undo: (key: string): Promise<void> => ask({ key, method: "POST", path: "/undo" }),
  undoCommit: (key: string, head: string): Promise<GitMessage> =>
    ask({ body: { head }, key, method: "POST", path: "/undo-commit" }),
  update: (key: string): Promise<GitLanding> => ask({ key, method: "POST", path: "/update" }),
  view: (key: string): Promise<GitView> => ask({ key }),
  worktree: (key: string, path: string): Promise<GitTreeDetail> => ask({ key, path: "/worktree", query: { path } }),
  worktrees: (key: string): Promise<GitTreeRow[]> => ask({ key, path: "/worktrees" }),
};
