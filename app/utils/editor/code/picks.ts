import type * as MonacoApi from "monaco-editor";
import type { GitBox } from "~~/shared/types/git/change";

/** One of a block stands before the numbers, and one of a single line, `isLine`, right after them. */
export interface PickBox {
  line: number;
  state: GitBox;
  isLine?: boolean;
}

export interface PickMarks {
  faint: number[];
  boxes: PickBox[];
}

/** A press that is held asks for each line it passes. In one column it is `isPaired`, as an old line has no box there. */
export interface PickPress {
  isOn: boolean;
  lines: number[];
  isLine?: boolean;
  isPaired?: boolean;
}

export interface PicksOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
  onBox: (press: PickPress) => void;
  onPoint?: (line?: number) => void;
}

export interface Picks {
  dispose: () => void;
  has: (line: number) => boolean;
  paint: (marks: PickMarks) => void;
}

const STATES: Record<GitBox, string> = {
  mix: "monaco-pick-box monaco-pick-mix",
  off: "monaco-pick-box",
  on: "monaco-pick-box monaco-pick-on",
};

const attach = ({ api, editor, onBox, onPoint }: PicksOptions): Picks => {
  const { GUTTER_GLYPH_MARGIN, GUTTER_LINE_DECORATIONS, GUTTER_LINE_NUMBERS } = api.editor.MouseTargetType;
  const faint = editor.createDecorationsCollection();
  const boxes = editor.createDecorationsCollection();
  let shown: PickBox[] = [];
  let stroke: { from: number; isOn: boolean } | undefined;
  let pointed: number | undefined;

  const boxAt = ({ position, type }: MonacoApi.editor.IMouseTarget): PickBox | undefined => {
    if (type !== GUTTER_GLYPH_MARGIN && type !== GUTTER_LINE_DECORATIONS) return undefined;
    const isLine = type === GUTTER_LINE_DECORATIONS;
    return shown.find((one) => one.line === position?.lineNumber && !!one.isLine === isLine);
  };

  const point = (line?: number): void => {
    if (line === pointed) return;
    pointed = line;
    onPoint?.(line);
  };

  const draw = (to: number): void => {
    if (!stroke) return;
    const { from, isOn } = stroke;
    const [top, end] = from < to ? [from, to] : [to, from];
    const lines = shown
      .filter(({ isLine, line, state }) => isLine && line >= top && line <= end && (state === "on") !== isOn)
      .map((one) => one.line);
    if (lines.length) onBox({ isLine: true, isOn, lines });
  };

  const listeners = [
    editor.onMouseDown(({ event, target }) => {
      const box = boxAt(target);
      if (!box || !event.leftButton) return;
      event.preventDefault();
      const { isLine, line, state } = box;
      const isOn = state !== "on";
      if (isLine) stroke = { from: line, isOn };
      onBox({ isLine, isOn, lines: [line] });
    }),
    editor.onMouseMove(({ event, target: { position, type } }) => {
      const isGutter = [GUTTER_GLYPH_MARGIN, GUTTER_LINE_DECORATIONS, GUTTER_LINE_NUMBERS].includes(type);
      if (!(event.browserEvent.buttons & 1)) stroke = undefined;
      if (stroke && position) draw(position.lineNumber);
      else point(isGutter ? position?.lineNumber : undefined);
    }),
    editor.onMouseLeave(() => point()),
  ];

  const paint = (marks: PickMarks): void => {
    const model = editor.getModel();
    if (!model) return;
    shown = marks.boxes;
    faint.set(
      marks.faint
        .filter((line) => line <= model.getLineCount())
        .map((line) => ({
          options: { inlineClassName: "monaco-pick-out" },
          range: new api.Range(line, 1, line, model.getLineMaxColumn(line)),
        })),
    );
    boxes.set(
      marks.boxes.map(({ isLine, line, state }) => ({
        options: isLine ? { linesDecorationsClassName: STATES[state] } : { glyphMarginClassName: STATES[state] },
        range: new api.Range(line, 1, line, 1),
      })),
    );
  };

  const dispose = (): void => {
    for (const listener of listeners) listener.dispose();
    faint.clear();
    boxes.clear();
  };

  return { dispose, has: (line) => shown.some((one) => one.line === line), paint };
};

export const EditorPicks = { attach };
