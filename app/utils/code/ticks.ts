import { range } from "es-toolkit";
import type { GitBox, GitRows } from "~~/shared/types/git/change";
import type { ReviewChange, ReviewFile } from "~~/shared/types/review";
import { Lines } from "~~/shared/utils/lines";
import type { PickMarks } from "~/utils/editor/code/picks";

/** The lines of a file that stay out of the commit, and the text they were picked in. */
export interface CodePart {
  file: ReviewFile;
  out: GitRows;
}

export interface CodeMarksOptions extends CodePart {
  pointed: number;
}

export interface CodeTickOptions extends CodePart {
  isOn: boolean;
  rows: GitRows;
}

export interface CodeSides {
  new: PickMarks;
  old: PickMarks;
}

interface RowSets {
  new: Set<number>;
  old: Set<number>;
}

const SIDES = ["old", "new"] as const;

const linesOf = ({ newEnd, newStart, oldEnd, oldStart }: ReviewChange): GitRows => ({
  new: range(newStart, newEnd),
  old: range(oldStart, oldEnd),
});

const allOf = ({ changes }: ReviewFile): GitRows => {
  const rows = changes.map(linesOf);
  return { new: rows.flatMap((one) => one.new), old: rows.flatMap((one) => one.old) };
};

const setsOf = (rows: GitRows): RowSets => ({ new: new Set(rows.new), old: new Set(rows.old) });

const inside = (rows: GitRows, all: RowSets): GitRows => ({
  new: rows.new.filter((line) => all.new.has(line)),
  old: rows.old.filter((line) => all.old.has(line)),
});

const countOf = (rows: GitRows): number => rows.new.length + rows.old.length;

const boxOf = (rows: GitRows, out: RowSets): GitBox => {
  const count = countOf(inside(rows, out));
  if (!count) return "on";
  return count === countOf(rows) ? "off" : "mix";
};

/** A line left out stays out while the file is edited, and so does what took its place. */
const carried = ({ file, out }: CodePart, next: ReviewFile): GitRows => {
  if (file.hash === next.hash) return out;
  const edits = Lines.changes(file.current, next.current);
  const moved = out.new.flatMap((line) => {
    const edit = edits.findLast((one) => one.oldStart <= line);
    if (!edit) return [line];
    return line < edit.oldEnd ? range(edit.newStart, edit.newEnd) : [line + edit.newEnd - edit.oldEnd];
  });
  return inside(allOf(next), setsOf({ new: moved, old: out.old }));
};

/** Where the two sides share one column, a line brings along the one it took the place of. */
const paired = ({ changes }: ReviewFile, rows: GitRows): GitRows => {
  const sets = setsOf(rows);
  const old = changes.flatMap(({ newEnd, newStart, oldEnd, oldStart }) =>
    newEnd === newStart
      ? []
      : range(oldStart, oldEnd).filter((line) => sets.new.has(Math.min(newStart + line - oldStart, newEnd - 1))),
  );
  return { new: rows.new, old: [...rows.old, ...old] };
};

const ticked = ({ file, isOn, out, rows }: CodeTickOptions): GitRows => {
  const sets = setsOf(out);
  for (const side of SIDES)
    for (const line of rows[side]) {
      if (isOn) sets[side].delete(line);
      else sets[side].add(line);
    }
  return inside(allOf(file), sets);
};

/** Each block has a box, and each of its lines has one while it is pointed at or only a part of it goes in. */
const marksOf = ({ file, out, pointed }: CodeMarksOptions): CodeSides => {
  const sets = setsOf(out);
  const marks: CodeSides = { new: { boxes: [], faint: [] }, old: { boxes: [], faint: [] } };
  for (const [at, change] of file.changes.entries()) {
    const rows = linesOf(change);
    const state = boxOf(rows, sets);
    const top = rows.new.length ? "new" : "old";
    const hasLines = state === "mix" || (pointed === at && Math.max(rows.new.length, rows.old.length) > 1);
    marks[top].boxes.push({ line: change[`${top}Start`] + 1, state });
    for (const side of SIDES)
      for (const line of rows[side]) {
        const isOut = sets[side].has(line);
        if (isOut) marks[side].faint.push(line + 1);
        if (hasLines) marks[side].boxes.push({ isLine: true, line: line + 1, state: isOut ? "off" : "on" });
      }
  }
  return marks;
};

const stateOf = ({ file, out }: CodePart): GitBox => boxOf(allOf(file), setsOf(out));

/** Which block holds these rows, or -1 where none does. */
const blockOf = ({ changes }: ReviewFile, rows: Partial<GitRows>): number => {
  const sets = setsOf({ new: [], old: [], ...rows });
  return changes.findIndex((one) => countOf(inside(linesOf(one), sets)) > 0);
};

export const CodeTicks = { allOf, blockOf, carried, linesOf, marksOf, paired, stateOf, ticked };
