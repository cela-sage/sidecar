import type * as MonacoApi from "monaco-editor";

export interface PickMarks {
  faint: number[];
  boxes: { line: number; isOn: boolean }[];
}

export interface PicksOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
  onBox: (line: number) => void;
}

export interface Picks {
  dispose: () => void;
  has: (line: number) => boolean;
  paint: (marks: PickMarks) => void;
}

const attach = ({ api, editor, onBox }: PicksOptions): Picks => {
  const faint = editor.createDecorationsCollection();
  const boxes = editor.createDecorationsCollection();
  let lines = new Set<number>();

  const clicked = editor.onMouseDown((event) => {
    const line = event.target.position?.lineNumber;
    if (event.target.type !== api.editor.MouseTargetType.GUTTER_GLYPH_MARGIN || !line || !lines.has(line)) return;
    event.event.preventDefault();
    onBox(line);
  });

  const paint = (marks: PickMarks): void => {
    const model = editor.getModel();
    if (!model) return;
    lines = new Set(marks.boxes.map((one) => one.line));
    faint.set(
      marks.faint
        .filter((line) => line <= model.getLineCount())
        .map((line) => ({
          options: { inlineClassName: "monaco-pick-out" },
          range: new api.Range(line, 1, line, model.getLineMaxColumn(line)),
        })),
    );
    boxes.set(
      marks.boxes.map(({ isOn, line }) => ({
        options: { glyphMarginClassName: isOn ? "monaco-pick-box monaco-pick-on" : "monaco-pick-box" },
        range: new api.Range(line, 1, line, 1),
      })),
    );
  };

  const dispose = (): void => {
    clicked.dispose();
    faint.clear();
    boxes.clear();
  };

  return { dispose, has: (line) => lines.has(line), paint };
};

export const EditorPicks = { attach };
