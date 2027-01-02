import type { GitChange } from "./change.ts";
import type { GitMaker } from "./person.ts";

export interface GitCommit {
  sha: string;
  subject: string;
  at: number;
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

export interface GitLogRow {
  sha: string;
  short: string;
  parents: string[];
  author: string;
  authoredAt: number;
  at: number;
  subject: string;
  refs: GitLogRef[];
  isLocal: boolean;
  maker?: GitMaker;
  tags?: string[];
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
  authoredAt: number;
  at: number;
  maker?: GitMaker;
  branches: string[];
  isLocal: boolean;
  parent: string;
  files: GitChange[];
}

/** `line` and `path` are where the line stood in the commit that wrote it. */
export interface GitBlameLine {
  line: number;
  path: string;
  sha: string;
  short: string;
  author: string;
  authoredAt: number;
  subject: string;
  maker?: GitMaker;
  isUncommitted?: boolean;
}
