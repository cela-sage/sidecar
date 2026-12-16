import type { ReviewChange } from "../../../../shared/types/review.ts";
import { Lines } from "../../../../shared/utils/lines.ts";

export interface GitPatchOptions {
  path: string;
  before: string;
  after: string;
  changes?: ReviewChange[];
}

const NO_NEWLINE = "\\ No newline at end of file\n";

const rangeOf = (start: number, count: number): string => `${count ? start + 1 : start},${count}`;

export interface PatchLinesOptions {
  prefix: string;
  lines: readonly string[];
  span: [number, number];
  endsInNewline: boolean;
}

const linesOf = ({ prefix, lines, span: [from, to], endsInNewline }: PatchLinesOptions): string => {
  let out = "";
  for (let at = from; at < to; at++) {
    out += `${prefix}${lines[at]}\n`;
    if (at === lines.length - 1 && !endsInNewline) out += NO_NEWLINE;
  }
  return out;
};

const of = ({ after, before, changes, path }: GitPatchOptions): string => {
  const from = Lines.split(before);
  const to = Lines.split(after);
  const hunks = (changes ?? Lines.changes(from, to)).map((change) => {
    const oldCount = change.oldEnd - change.oldStart;
    const newCount = change.newEnd - change.newStart;
    return [
      `@@ -${rangeOf(change.oldStart, oldCount)} +${rangeOf(change.newStart, newCount)} @@\n`,
      linesOf({
        prefix: "-",
        lines: from,
        span: [change.oldStart, change.oldEnd],
        endsInNewline: before.endsWith("\n"),
      }),
      linesOf({ prefix: "+", lines: to, span: [change.newStart, change.newEnd], endsInNewline: after.endsWith("\n") }),
    ].join("");
  });
  return hunks.length ? `--- a/${path}\n+++ b/${path}\n${hunks.join("")}` : "";
};

export const Patch = { of };
