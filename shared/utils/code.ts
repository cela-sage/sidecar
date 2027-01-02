const PREFIX = "code:";

const of = (project: string): string => `${PREFIX}${project}`;

const projectOf = (key: string): string | undefined => (key.startsWith(PREFIX) ? key.slice(PREFIX.length) : undefined);

/** A project's Code reads files and git the way a conversation does, under a key of its own. */
export const CodeKeys = { of, projectOf };

const WORD = /(?:--)?[\w$]+(?:-+[\w$]+)*/g;

export interface CodeWord {
  name: string;
  start: number;
}

/** The name at a column of a line, whole where it holds hyphens, with the column it starts at. Both count from 1. */
const at = (row: string, column: number): CodeWord | undefined => {
  for (const { 0: name, index } of row.matchAll(WORD))
    if (index < column && column <= index + name.length + 1) return { name, start: index + 1 };
  return undefined;
};

export const CodeWords = { at };
