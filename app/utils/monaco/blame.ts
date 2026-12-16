import type * as MonacoApi from "monaco-editor";

export interface BlameMark {
  text: string;
  tip: string;
}

export interface BlameOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
  onLine: (line: number) => void;
}

export interface Blames {
  dispose: () => void;
  paint: (marks: BlameMark[]) => void;
}

const WIDTH = 22;
const PLAIN_CHARS = 3;
const NUMBER_CHARS = 5;

const attach = ({ api, editor, onLine }: BlameOptions): Blames => {
  const hovers = editor.createDecorationsCollection();
  let marks: BlameMark[] = [];

  const clicked = editor.onMouseDown((event) => {
    const line = event.target.position?.lineNumber;
    if (event.target.type !== api.editor.MouseTargetType.GUTTER_LINE_NUMBERS || !line || !marks[line - 1]) return;
    event.event.preventDefault();
    onLine(line);
  });

  const paint = (next: BlameMark[]): void => {
    marks = next;
    if (!next.length) {
      editor.updateOptions({ lineNumbers: "on", lineNumbersMinChars: PLAIN_CHARS });
      hovers.clear();
      return;
    }
    editor.updateOptions({
      lineNumbers: (line) => `${(next[line - 1]?.text ?? "").slice(0, WIDTH).padEnd(WIDTH)} ${line}`,
      lineNumbersMinChars: WIDTH + NUMBER_CHARS,
    });
    hovers.set(
      next.map((mark, index) => ({
        options: { lineNumberHoverMessage: { value: mark.tip } },
        range: new api.Range(index + 1, 1, index + 1, 1),
      })),
    );
  };

  const dispose = (): void => {
    clicked.dispose();
    hovers.clear();
  };

  return { dispose, paint };
};

/** How many characters Blame adds to the side it paints. */
const EXTRA_CHARS = WIDTH + NUMBER_CHARS - PLAIN_CHARS;

export const EditorBlame = { EXTRA_CHARS, attach };
