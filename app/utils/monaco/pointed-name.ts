import type * as MonacoApi from "monaco-editor";
import { CodeWords } from "~~/shared/utils/code";

/** A name in the code from `column` up to `toColumn`. */
export interface NameSpan {
  column: number;
  line: number;
  toColumn: number;
}

export interface PointedNameOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
  onGo: (name: NameSpan) => void;
  onLead: (name?: NameSpan) => void;
  onPoint: (name?: NameSpan) => void;
  spanAt: (at: MonacoApi.IPosition) => NameSpan | undefined;
}

export interface PointedName {
  close: () => void;
  dispose: () => void;
  host: HTMLElement;
  underline: (name?: NameSpan) => void;
}

const DWELL_MS = 350;
const GRACE_MS = 200;

const isSame = (one?: NameSpan, other?: NameSpan): boolean =>
  one?.line === other?.line && one?.column === other?.column;

/** Tells which name the pointer rests on, with `host` under it, and which one a ⌘ click would go from. `spanAt` is for what isn't a word. */
const attach = ({ api, editor, onGo, onLead, onPoint, spanAt }: PointedNameOptions): PointedName => {
  const { ContentWidgetPositionPreference, MouseTargetType } = api.editor;
  const host = document.createElement("div");
  const lit = editor.createDecorationsCollection();
  const led = editor.createDecorationsCollection();
  const keys = new AbortController();
  let pointed: NameSpan | undefined;
  let shown: NameSpan | undefined;
  let leads: NameSpan | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const widget: MonacoApi.editor.IContentWidget = {
    allowEditorOverflow: true,
    getDomNode: () => host,
    getId: () => "pointed-name",
    getPosition: () =>
      shown
        ? {
            position: { column: shown.column, lineNumber: shown.line },
            preference: [ContentWidgetPositionPreference.BELOW, ContentWidgetPositionPreference.ABOVE],
          }
        : null, // external contract
  };

  const rangeOf = ({ column, line, toColumn }: NameSpan): MonacoApi.IRange =>
    new api.Range(line, column, line, toColumn);

  const show = (next?: NameSpan): void => {
    clearTimeout(timer);
    if (isSame(next, shown)) return;
    shown = next;
    lit.set(next ? [{ options: { className: "monaco-named" }, range: rangeOf(next) }] : []);
    onPoint(next);
    editor.layoutContentWidget(widget);
  };

  const close = (): void => show();

  const later = (next?: NameSpan): void => {
    clearTimeout(timer);
    if (!isSame(next, shown)) timer = setTimeout(() => show(next), next ? DWELL_MS : GRACE_MS);
  };

  const lead = (next?: NameSpan): void => {
    if (isSame(next, leads)) return;
    leads = next;
    led.clear();
    onLead(next);
  };

  const underline = (name?: NameSpan): void => {
    const isThere = !!name && isSame(name, leads);
    led.set(isThere ? [{ options: { inlineClassName: "monaco-way" }, range: rangeOf(name) }] : []);
  };

  const nameAt = ({ target }: MonacoApi.editor.IEditorMouseEvent): NameSpan | undefined => {
    const at = target.type === MouseTargetType.CONTENT_TEXT ? target.position : undefined;
    const row = at && editor.getModel()?.getLineContent(at.lineNumber);
    if (!at || !row) return undefined;
    const word = CodeWords.at(row, at.column);
    return word ? { column: word.start, line: at.lineNumber, toColumn: word.start + word.name.length } : spanAt(at);
  };

  const isHeld = ({ ctrlKey, metaKey }: { ctrlKey: boolean; metaKey: boolean }): boolean => metaKey || ctrlKey;

  const move = (event: MonacoApi.editor.IEditorMouseEvent): void => {
    if (event.target.type === MouseTargetType.CONTENT_WIDGET) return clearTimeout(timer);
    pointed = event.event.browserEvent.buttons ? undefined : nameAt(event);
    const isLeading = isHeld(event.event);
    lead(isLeading ? pointed : undefined);
    later(isLeading && !isSame(pointed, shown) ? undefined : pointed);
  };

  const press = (event: MonacoApi.editor.IEditorMouseEvent): void => {
    if (event.target.type === MouseTargetType.CONTENT_WIDGET) return;
    close();
    const name = event.event.leftButton && isHeld(event.event) ? nameAt(event) : undefined;
    if (!name) return;
    event.event.preventDefault();
    onGo(name);
  };

  const leave = (): void => {
    pointed = undefined;
    lead();
    later();
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Meta" || event.key === "Control") lead(event.type === "keydown" ? pointed : undefined);
    if (event.type !== "keydown" || event.key !== "Escape" || !shown) return;
    event.stopPropagation();
    close();
  };

  for (const type of ["keydown", "keyup"] as const)
    window.addEventListener(type, onKey, { capture: true, signal: keys.signal });
  window.addEventListener("blur", () => lead(), { signal: keys.signal });
  host.addEventListener("pointerenter", () => clearTimeout(timer), { signal: keys.signal });
  host.addEventListener("pointerleave", () => later(), { signal: keys.signal });
  editor.addContentWidget(widget);
  const sizes = new ResizeObserver(() => editor.layoutContentWidget(widget));
  sizes.observe(host);
  const heard = [
    editor.onMouseMove(move),
    editor.onMouseDown(press),
    editor.onMouseLeave(leave),
    editor.onDidChangeModel(close),
    editor.onDidChangeModelContent(close),
    editor.onDidScrollChange((event) => (event.scrollTopChanged || event.scrollLeftChanged) && close()),
  ];

  const dispose = (): void => {
    for (const one of heard) one.dispose();
    clearTimeout(timer);
    keys.abort();
    sizes.disconnect();
    lit.clear();
    led.clear();
    editor.removeContentWidget(widget);
  };

  return { close, dispose, host, underline };
};

export const PointedName = { attach };
