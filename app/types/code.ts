import type { CodeAgent, CodeLineAt, CodeRef } from "~~/shared/types/code";

export type CodeVersion =
  | { kind: "disk" }
  | { kind: "branch"; name: string }
  | { kind: "commit"; rev: string; to: string }
  | { kind: "work"; tree: string };

/** `path` starts at the repo. A loose tab gives its place to the next file that is opened. */
export interface CodeTab {
  path: string;
  version: CodeVersion;
  agent?: CodeAgent;
  from?: string;
  isLoose?: boolean;
  line?: number;
}

/** `tree` is the checkout that is open, and `folds` the branch list's folders that are turned. */
export interface CodeLeft {
  tabs: CodeTab[];
  folds?: string[];
  isAll?: boolean;
  ref?: CodeRef;
  tab?: string;
  tree?: string;
}

/** Who made a commit, with the agent where it was one. */
export interface CodeAuthor {
  name: string;
  maker?: CodeAgent;
}

export type CodePick =
  { kind: "branch" } | { kind: "commit"; sha: string; at?: CodeLineAt } | { kind: "work"; tree: string };
