import { Lines } from "../../../../shared/utils/lines.ts";

export interface Text {
  lines: string[];
  hasEol: boolean;
}

export interface PatchHunk {
  newStart: number;
  newLines: number;
  lines: string[];
}

export interface PickOptions {
  original: Text;
  current: Text;
  old: readonly number[];
  new: readonly number[];
  isAccept: boolean;
}

const textOf = (source?: string): Text =>
  !source
    ? { lines: [], hasEol: false }
    : {
        lines: (source.endsWith("\n") ? source.slice(0, -1) : source).split("\n"),
        hasEol: source.endsWith("\n"),
      };

const sourceOf = ({ lines, hasEol }: Text): string =>
  lines.length === 0 ? "" : lines.join("\n") + (hasEol ? "\n" : "");

// Walked row by row, as the review pairs them, so a picked line lands where its row sits.
const pick = ({ original, current, old, new: picked, isAccept }: PickOptions): Text => {
  const target = isAccept ? original : current;
  const lines = [...target.lines];
  for (const change of Lines.changes(original.lines, current.lines).reverse()) {
    const merged: string[] = [];
    for (let k = 0; k < Math.max(change.oldEnd - change.oldStart, change.newEnd - change.newStart); k++) {
      const was = change.oldStart + k;
      const now = change.newStart + k;
      if (was < change.oldEnd && old.includes(was) !== isAccept) merged.push(original.lines[was] ?? "");
      if (now < change.newEnd && picked.includes(now) === isAccept) merged.push(current.lines[now] ?? "");
    }
    if (isAccept) lines.splice(change.oldStart, change.oldEnd - change.oldStart, ...merged);
    else lines.splice(change.newStart, change.newEnd - change.newStart, ...merged);
  }
  const other = isAccept ? current : original;
  const source = target.lines.length > 0 ? target : other;
  return { lines, hasEol: source.hasEol };
};

export interface DiffLocateOptions {
  lines: readonly string[];
  block: readonly string[];
  near: number;
}

const locate = ({ lines, block, near }: DiffLocateOptions): number => {
  const fits = (at: number): boolean =>
    at >= 0 && at + block.length <= lines.length && block.every((line, i) => lines[at + i] === line);
  for (let distance = 0; distance <= 50; distance++) {
    if (fits(near + distance)) return near + distance;
    if (fits(near - distance)) return near - distance;
  }
  return -1;
};

// Rebuilds the text a Bash command started from, out of the hunks it reported against the result.
const unapply = (after: Text, hunks: readonly PatchHunk[]): Text | undefined => {
  const text = { lines: [...after.lines], hasEol: after.hasEol };
  let hadEol = text.hasEol;
  for (const hunk of [...hunks].reverse()) {
    const body = hunk.lines.filter((line) => !line.startsWith("\\"));
    const removedSide = body.filter((line) => !line.startsWith("+")).map((line) => line.slice(1));
    const addedSide = body.filter((line) => !line.startsWith("-")).map((line) => line.slice(1));
    const near = hunk.newLines === 0 ? hunk.newStart : hunk.newStart - 1;
    const at = locate({ lines: text.lines, block: addedSide, near: Math.max(0, near) });
    if (at < 0) return undefined;
    text.lines.splice(at, addedSide.length, ...removedSide);
    for (const [i, line] of hunk.lines.entries()) {
      if (!line.startsWith("\\")) continue;
      const before = hunk.lines[i - 1]?.[0];
      if (before === "-" || before === " ") hadEol = false;
      if (before === "+") hadEol = true;
    }
  }
  return { lines: text.lines, hasEol: hadEol };
};

export const ReviewDiff = { pick, sourceOf, textOf, unapply };
