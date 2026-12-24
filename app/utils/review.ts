import type { ReviewFile } from "~~/shared/types/review";

// A side with no line on that row holds -1, because 0 is a real line.
export type ReviewRow =
  | { kind: "same"; key: string; old: number; new: number }
  | { kind: "change"; key: string; change: number; old: number; new: number; isFirst: boolean }
  | { kind: "fold"; key: string; count: number };

// 1-based, as Sidecar's mod takes them.
export interface ReviewPicks {
  old: number[];
  new: number[];
}

// A reject pressed on a tree row, carried up so the face can open the composer under it.
export interface ReviewRowRejected {
  event: MouseEvent;
  path: string;
  count: number;
}

const hunkOf = (file: ReviewFile, change: number): ReviewPicks => {
  const c = file.changes[change];
  if (!c) return { old: [], new: [] };
  const span = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, k) => from + k + 1);
  return { old: span(c.oldStart, c.oldEnd), new: span(c.newStart, c.newEnd) };
};

const counts = (file: ReviewFile): { added: number; removed: number } => {
  const sum = { added: 0, removed: 0 };
  for (const c of file.changes) {
    sum.added += c.newEnd - c.newStart;
    sum.removed += c.oldEnd - c.oldStart;
  }
  return sum;
};

const spanOf = (lines: readonly number[]): string => {
  const sorted = [...lines].sort((a, b) => a - b);
  if (sorted.length === 1) return `line ${sorted[0]}`;
  return `lines ${sorted[0]}-${sorted.at(-1)}`;
};

// A tree row stands for every file still under it, so a folder's press carries those paths, never the folder.
const under = (files: readonly ReviewFile[], path: string): string[] => {
  return files.filter((file) => file.path === path || file.path.startsWith(`${path}/`)).map((file) => file.path);
};

export const Review = { counts, hunkOf, spanOf, under };
