import type { CodeAgent, CodeEditTry, CodeLineAt, CodeRef } from "~~/shared/types/code";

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

/** Where a tab was left for another place in the code. */
export interface CodeStep {
  column: number;
  line: number;
  tab: CodeTab;
  to: string;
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
  | { kind: "branch" }
  | { kind: "commit"; sha: string; at?: CodeLineAt }
  | { kind: "work"; tree: string; at?: CodeLineAt };

/** Whole lines of the open file, the first at `from`. Only the `hearer` changes one that is not `canWrite`. `words` say what to change where that is known. */
export interface CodePicked {
  canWrite: boolean;
  file: string;
  from: number;
  path: string;
  rows: string[];
  tree: string;
  hearer?: CodeAgent;
  words?: string;
}

/** `tried` is what Claude wrote for them so far, `coming` what it writes now, and `telling` how far a message to the agent is. */
export interface CodeEdit {
  asked: string;
  at: CodePicked;
  isLost: boolean;
  isWriting: boolean;
  said: string[];
  tried: CodeEditTry[];
  words: string;
  coming?: string[];
  failure?: string;
  telling?: "going" | "there";
}

export type CodeEditStep = "asking" | "writing" | "written" | "sent";
