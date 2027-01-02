import type * as MonacoApi from "monaco-editor";
import type { CodeMistake } from "~~/shared/types/code";

export interface MistakesOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
}

export interface Mistakes {
  at: (at: MonacoApi.IPosition) => CodeMistake | undefined;
  dispose: () => void;
  paint: (mistakes: CodeMistake[]) => void;
}

/** Underlines each mistake, and knows where it has moved to since it was found. */
const attach = ({ api, editor }: MistakesOptions): Mistakes => {
  const marks = editor.createDecorationsCollection();
  let held: CodeMistake[] = [];

  const paint = (mistakes: CodeMistake[]): void => {
    held = mistakes;
    marks.set(
      mistakes.map(({ column, line, toColumn, toLine }) => ({
        options: {
          className: "monaco-mistake",
          stickiness: api.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        },
        range: new api.Range(line, column, toLine, Math.max(toColumn, line === toLine ? column + 1 : 1)),
      })),
    );
  };

  const at = (spot: MonacoApi.IPosition): CodeMistake | undefined => {
    const index = held.findIndex((_, n) => marks.getRange(n)?.containsPosition(spot));
    const range = marks.getRange(index);
    const mistake = held[index];
    if (!mistake || !range) return undefined;
    const { endColumn: toColumn, endLineNumber: toLine, startColumn: column, startLineNumber: line } = range;
    return { column, line, toColumn, toLine, words: mistake.words };
  };

  return { at, dispose: () => marks.clear(), paint };
};

export const Mistakes = { attach };
