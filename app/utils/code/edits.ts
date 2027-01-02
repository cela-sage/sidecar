import { minBy } from "es-toolkit";
import type { ReviewChange } from "~~/shared/types/review";
import { Lines } from "~~/shared/utils/lines";
import type { CodeEdit, CodeEditStep, CodePicked } from "~/types/code";
import { EditorNotes } from "~/utils/editor/code/notes";

const stepOf = ({ isWriting, telling, tried }: CodeEdit): CodeEditStep => {
  if (telling) return "sent";
  if (isWriting) return "writing";
  return tried.length ? "written" : "asking";
};

const rowsOf = ({ coming, tried }: CodeEdit): string[] | undefined => coming ?? tried.at(-1)?.rows;

/** While lines still come in, the picked ones after the last one reached are not gone yet. */
const changesOf = (edit: CodeEdit): ReviewChange[] => {
  const { at, coming } = edit;
  const rows = rowsOf(edit);
  if (!rows) return [];
  const changes = Lines.changes(at.rows, rows);
  const last = changes.at(-1);
  if (!coming || last?.oldEnd !== at.rows.length) return changes;
  const reached = { ...last, oldEnd: Math.min(last.oldEnd, last.oldStart + last.newEnd - last.newStart) };
  return [...changes.slice(0, -1), reached];
};

/** Where the picked lines are after the file changed around them, the nearest place that still holds all of them. */
const placeOf = (lines: readonly string[], { from, rows }: CodePicked): number | undefined => {
  const isAt = (at: number): boolean => rows.every((row, n) => lines[at - 1 + n] === row);
  if (isAt(from)) return from;
  const found = lines.flatMap((_, at) => (isAt(at + 1) ? [at + 1] : []));
  return minBy(found, (at) => Math.abs(at - from));
};

const messageOf = ({ at }: CodeEdit, words: string): string => {
  const { file, from, rows } = at;
  const lines = EditorNotes.spanOf([from, from + rows.length - 1]);
  return [`About ${lines} of ${homePath(file)}:`, `\`\`\`\n${rows.join("\n")}\n\`\`\``, words].join("\n\n");
};

export const CodeEdits = { changesOf, messageOf, placeOf, rowsOf, stepOf };
