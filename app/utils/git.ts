import type { GitKind } from "~~/shared/types/git";

const WORD: Record<GitKind, string> = {
  A: "Added",
  D: "Deleted",
  M: "Modified",
  R: "Renamed",
  U: "Untracked",
};

const TONE: Record<GitKind, string> = {
  A: "added",
  D: "deleted",
  M: "modified",
  R: "modified",
  U: "untracked",
};

export const GitKinds = { TONE, WORD };
