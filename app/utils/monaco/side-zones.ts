import type * as MonacoApi from "monaco-editor";
import type { LineSpan } from "../editor/code/notes";

export interface SideZonesOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
}

export interface SideLight {
  isPointed: boolean;
  lines: LineSpan;
}

export interface SideZones {
  dispose: () => void;
  fit: (id: string, height: number) => void;
  light: (spans: SideLight[]) => void;
  move: (id: string, afterLine: number) => void;
  place: (options: SideZonesPlaceOptions) => void;
  remove: (id: string) => void;
  reveal: (lines: LineSpan) => void;
}

interface Placed {
  delegate: MonacoApi.editor.IViewZone;
  host: HTMLElement;
  widget: MonacoApi.editor.IOverlayWidget;
  zone?: string;
}

const START_HEIGHT = 120;

export interface SideZonesPlaceOptions {
  id: string;
  afterLine: number;
  host: HTMLElement;
}

// setValue keeps the zones yet destroys every decoration, which a turn rewriting the file does.
const attach = ({ api, editor }: SideZonesOptions): SideZones => {
  const placed = new Map<string, Placed>();
  const lit = editor.createDecorationsCollection();
  let shown: SideLight[] = [];

  const frame = (host: HTMLElement): void => {
    const info = editor.getLayoutInfo();
    host.style.left = `${info.contentLeft}px`;
    host.style.width = `${Math.max(0, info.width - info.contentLeft - info.verticalScrollbarWidth - info.minimap.minimapWidth)}px`;
  };

  const addZone = (one: Placed): void => {
    editor.changeViewZones((accessor) => {
      one.zone = accessor.addZone(one.delegate);
    });
  };

  const place = ({ id, afterLine, host }: SideZonesPlaceOptions): void => {
    if (placed.has(id)) return;
    host.style.position = "absolute";
    host.style.top = "-100000px";
    frame(host);
    const one: Placed = {
      delegate: {
        afterLineNumber: afterLine,
        domNode: document.createElement("div"),
        heightInPx: START_HEIGHT,
        onDomNodeTop: (top) => {
          host.style.top = `${top}px`;
        },
        suppressMouseDown: true,
      },
      host,
      widget: { getDomNode: () => host, getId: () => `side-question.${id}`, getPosition: () => null }, // external contract: Monaco
    };
    placed.set(id, one);
    editor.addOverlayWidget(one.widget);
    addZone(one);
  };

  const layout = ({ zone }: Placed): void =>
    editor.changeViewZones((accessor) => {
      if (zone) accessor.layoutZone(zone);
    });

  /** Keeps `host` in the page, so the field in it keeps its focus. */
  const move = (id: string, afterLine: number): void => {
    const one = placed.get(id);
    if (!one) return;
    one.delegate.afterLineNumber = afterLine;
    layout(one);
  };

  // A zone scrolled out of view reports no height, so a zero would collapse the room for good.
  const fit = (id: string, height: number): void => {
    const one = placed.get(id);
    if (!one || height <= 0 || one.delegate.heightInPx === height) return;
    one.delegate.heightInPx = height;
    layout(one);
  };

  const remove = (id: string): void => {
    const one = placed.get(id);
    if (!one) return;
    editor.changeViewZones((accessor) => {
      if (one.zone) accessor.removeZone(one.zone);
    });
    editor.removeOverlayWidget(one.widget);
    placed.delete(id);
  };

  const light = (spans: SideLight[]): void => {
    shown = spans;
    const count = editor.getModel()?.getLineCount() ?? 0;
    lit.set(
      spans
        .filter(({ lines }) => lines[0] <= count)
        .map(({ isPointed, lines }) => ({
          options: { className: isPointed ? "monaco-pointed" : "monaco-asked", isWholeLine: true },
          range: new api.Range(lines[0], 1, Math.min(lines[1], count), 1),
        })),
    );
  };

  const reveal = ([first, last]: LineSpan): void => {
    editor.revealLinesInCenterIfOutsideViewport(first, last);
  };

  const listeners = [
    editor.onDidLayoutChange(() => {
      for (const one of placed.values()) frame(one.host);
    }),
    editor.onDidChangeModel(() => {
      for (const one of placed.values()) addZone(one);
      light(shown);
    }),
    editor.onDidChangeModelContent((event) => {
      if (event.isFlush) light(shown);
    }),
  ];

  const dispose = (): void => {
    for (const listener of listeners) listener.dispose();
    for (const id of [...placed.keys()]) remove(id);
    lit.clear();
  };

  return { dispose, fit, light, move, place, remove, reveal };
};

export const SideZones = { attach };
