import { clamp, isEqual } from "es-toolkit";
import type * as MonacoApi from "monaco-editor";
import { EditorNotes, type LineSpan } from "../editor/code/notes";

export interface PickedLinesOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
  onPick: (lines?: LineSpan) => void;
}

export interface PickedLines {
  again: () => void;
  dispose: () => void;
  host: HTMLElement;
}

const GAP = 12;
const EDGE = 8;

/** Tells which lines are selected once the mouse or the keys let go, and keeps `host` after the last one of them. */
const attach = ({ api, editor, onPick }: PickedLinesOptions): PickedLines => {
  const host = document.createElement("div");
  host.style.position = "absolute";
  const widget: MonacoApi.editor.IOverlayWidget = {
    getDomNode: () => host,
    getId: () => "picked-lines",
    getPosition: () => null, // external contract
  };
  let lines: LineSpan | undefined;

  const lay = (): void => {
    const model = editor.getModel();
    const last = lines?.[1];
    const end = last && model && last <= model.getLineCount() ? model.getLineMaxColumn(last) : 0;
    const offset = last && end ? editor.getOffsetForColumn(last, end) : -1;
    host.hidden = offset < 0;
    if (!last || offset < 0) return;
    const { contentLeft, minimap, verticalScrollbarWidth, width } = editor.getLayoutInfo();
    const right = width - verticalScrollbarWidth - minimap.minimapWidth - EDGE - host.offsetWidth;
    const height = editor.getOption(api.editor.EditorOption.lineHeight);
    host.style.left = `${clamp(contentLeft + offset - editor.getScrollLeft() + GAP, contentLeft, Math.max(contentLeft, right))}px`;
    host.style.top = `${editor.getTopForPosition(last, end) - editor.getScrollTop() + (height - host.offsetHeight) / 2}px`;
  };

  const tell = (next?: LineSpan): void => {
    if (!next && !lines) return;
    lines = next;
    onPick(next);
    lay();
  };

  const pickedOf = (): LineSpan | undefined =>
    editor.getSelection()?.isEmpty() === false ? EditorNotes.linesOf(editor) : undefined;

  const again = (): void => tell(pickedOf());

  // A key let go without moving the selection, such as the one that opened the field, picks nothing new.
  const settle = (): void => {
    const next = pickedOf();
    if (!isEqual(next, lines)) tell(next);
  };

  editor.addOverlayWidget(widget);
  const sizes = new ResizeObserver(lay);
  sizes.observe(host);
  const heard = [
    editor.onMouseUp(settle),
    editor.onKeyUp(settle),
    editor.onDidChangeCursorSelection(({ selection }) => selection.isEmpty() && tell()),
    editor.onDidChangeModel(() => tell()),
    editor.onDidChangeModelContent(() => tell()),
    editor.onDidContentSizeChange(lay),
    editor.onDidLayoutChange(lay),
    editor.onDidScrollChange(lay),
  ];

  const dispose = (): void => {
    for (const one of heard) one.dispose();
    sizes.disconnect();
    editor.removeOverlayWidget(widget);
    tell();
  };

  return { again, dispose, host };
};

export const PickedLines = { attach };
