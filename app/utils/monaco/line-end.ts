import type * as MonacoApi from "monaco-editor";

export interface LineEndOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
  onLine: (line?: number) => void;
}

export interface LineEnd {
  dispose: () => void;
  host: HTMLElement;
}

const GAP = 12;

/** Keeps `host` in the room after the line the pointer is on, or else the caret's, while nothing is selected. Only what is in it takes a press. */
const attach = ({ api, editor, onLine }: LineEndOptions): LineEnd => {
  const { EditorOption, MouseTargetType } = api.editor;
  const host = document.createElement("div");
  host.style.position = "absolute";
  host.style.pointerEvents = "none";
  const widget: MonacoApi.editor.IOverlayWidget = {
    getDomNode: () => host,
    getId: () => "line-end",
    getPosition: () => null, // external contract
  };
  let pointed: number | undefined;
  let line: number | undefined;

  const lay = (): void => {
    const model = editor.getModel();
    const end = line && model && line <= model.getLineCount() ? model.getLineMaxColumn(line) : 0;
    const offset = line && end ? editor.getOffsetForColumn(line, end) : -1;
    host.hidden = offset < 0;
    if (!line || offset < 0) return;
    const { contentLeft, minimap, verticalScrollbarWidth, width } = editor.getLayoutInfo();
    const left = contentLeft + offset - editor.getScrollLeft() + GAP;
    host.style.top = `${editor.getTopForPosition(line, end) - editor.getScrollTop()}px`;
    host.style.left = `${left}px`;
    host.style.width = `${Math.max(0, width - verticalScrollbarWidth - minimap.minimapWidth - left)}px`;
    host.style.height = `${editor.getOption(EditorOption.lineHeight)}px`;
  };

  const settle = (): void => {
    const isPicking = editor.getSelection()?.isEmpty() === false;
    const own = pointed ?? (editor.hasTextFocus() ? editor.getPosition()?.lineNumber : undefined);
    line = isPicking ? undefined : own;
    onLine(line);
    lay();
  };

  const point = ({ target }: MonacoApi.editor.IEditorMouseEvent): void => {
    if (target.type === MouseTargetType.OVERLAY_WIDGET) return;
    const isBelow = target.type === MouseTargetType.CONTENT_EMPTY && target.detail.isAfterLines;
    const next = isBelow ? undefined : target.position?.lineNumber;
    if (next === pointed) return;
    pointed = next;
    settle();
  };

  const leave = (): void => {
    pointed = undefined;
    settle();
  };

  editor.addOverlayWidget(widget);
  const heard = [
    editor.onMouseMove(point),
    editor.onMouseLeave(leave),
    editor.onDidFocusEditorText(settle),
    editor.onDidBlurEditorText(settle),
    editor.onDidChangeCursorSelection(settle),
    editor.onDidChangeModel(settle),
    editor.onDidChangeModelContent(lay),
    editor.onDidContentSizeChange(lay),
    editor.onDidLayoutChange(lay),
    editor.onDidScrollChange(lay),
  ];
  settle();

  const dispose = (): void => {
    for (const one of heard) one.dispose();
    editor.removeOverlayWidget(widget);
  };

  return { dispose, host };
};

export const LineEnd = { attach };
