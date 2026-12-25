import type { GitChange } from "./change.ts";
import type { GitCommit } from "./log.ts";
import type { GitPerson } from "./person.ts";

export interface GitAgainst {
  label: string;
  mergeBase: string;
  scope: string;
  heads: [string, string];
  commits: GitCommit[];
  total: number;
  files: GitChange[];
}

export interface GitCompare extends GitAgainst {
  left: string;
  right: string;
  rightSha: string;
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
