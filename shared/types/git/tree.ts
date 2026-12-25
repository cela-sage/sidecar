import type { GitChange } from "./change.ts";
import type { GitCommit } from "./log.ts";
import type { GitPerson } from "./person.ts";
import type { GitPanel } from "./plan.ts";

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
