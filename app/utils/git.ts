import type { GitBox, GitKind, GitRows, GitWorkChange } from "~~/shared/types/git";
import type { ReviewChange } from "~~/shared/types/review";

export interface GitDiffRow {
  old: number;
  new: number;
}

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

const ofAll = (rows: GitWorkChange[]): GitBox => {
  if (rows.length && rows.every((one) => one.box === "on")) return "on";
  return rows.some((one) => one.box !== "off") ? "mix" : "off";
};

export const GitBoxes = { ofAll };

// A side with no line on that row holds -1, because 0 is a real line.
const rowsOf = (hunk: ReviewChange): GitDiffRow[] =>
  Array.from({ length: Math.max(hunk.oldEnd - hunk.oldStart, hunk.newEnd - hunk.newStart) }, (_, k) => ({
    new: hunk.newStart + k < hunk.newEnd ? hunk.newStart + k : -1,
    old: hunk.oldStart + k < hunk.oldEnd ? hunk.oldStart + k : -1,
  }));

const linesOf = (rows: GitDiffRow[]): GitRows => ({
  new: rows.flatMap((row) => (row.new >= 0 ? [row.new] : [])),
  old: rows.flatMap((row) => (row.old >= 0 ? [row.old] : [])),
});

const isRowOn = (row: GitDiffRow, staged: GitRows): boolean =>
  (row.old < 0 || staged.old.includes(row.old)) && (row.new < 0 || staged.new.includes(row.new));

const isRowTouched = (row: GitDiffRow, staged: GitRows): boolean =>
  staged.old.includes(row.old) || staged.new.includes(row.new);

const stateOf = (rows: GitDiffRow[], staged: GitRows): GitBox => {
  if (rows.every((row) => isRowOn(row, staged))) return "on";
  return rows.some((row) => isRowTouched(row, staged)) ? "mix" : "off";
};

const whereOf = (hunk: ReviewChange): { place: string; subject: string } => {
  if (hunk.newEnd === hunk.newStart) {
    const count = hunk.oldEnd - hunk.oldStart;
    return {
      place: `line ${hunk.oldStart + 1} in HEAD`,
      subject: `${count === 1 ? "A removed line comes" : `${count} removed lines come`}`,
    };
  }
  const span =
    hunk.newEnd - hunk.newStart === 1 ? `line ${hunk.newStart + 1}` : `lines ${hunk.newStart + 1}-${hunk.newEnd}`;
  return {
    place: `${span} on disk`,
    subject: `${span.charAt(0).toUpperCase()}${span.slice(1)} ${hunk.newEnd - hunk.newStart === 1 ? "goes" : "go"}`,
  };
};

export const GitPicks = { isRowOn, linesOf, rowsOf, stateOf, whereOf };
