import type * as MonacoApi from "monaco-editor";
import type { ReviewChange } from "~~/shared/types/review";

export interface EditRowsOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
}

/** `changes` say which of the picked lines, the first at `from`, go away for which of `rows`. */
export interface EditRowsShown {
  changes: ReviewChange[];
  from: number;
  rows: string[];
}

export interface EditRows {
  dispose: () => void;
  paint: (shown?: EditRowsShown) => Promise<void>;
}

interface Drawing {
  change: ReviewChange;
  from: number;
  html: string[];
}

interface Placed {
  id: string;
  numbers: HTMLElement;
  zone: MonacoApi.editor.IViewZone;
}

const rowOf = (className: string): HTMLElement => {
  const row = document.createElement("div");
  row.className = className;
  return row;
};

/** Draws new lines under the ones they replace, in the editor's own colours, with the text it holds left as it is. */
const attach = ({ api: monaco, editor }: EditRowsOptions): EditRows => {
  const gone = editor.createDecorationsCollection();
  let placed: Placed[] = [];
  let ticket = 0;

  const fit = (): void => {
    const grown = placed.filter(({ numbers, zone }) => {
      const body = zone.domNode.firstElementChild;
      if (!(body instanceof HTMLElement) || !body.offsetHeight) return false;
      for (const [at, row] of [...body.children].entries()) {
        const number = numbers.children[at];
        if (row instanceof HTMLElement && number instanceof HTMLElement) number.style.height = `${row.offsetHeight}px`;
      }
      const isFitting = zone.heightInPx === body.offsetHeight;
      zone.heightInPx = body.offsetHeight;
      return !isFitting;
    });
    if (grown.length)
      editor.changeViewZones((accessor) => {
        for (const { id } of grown) accessor.layoutZone(id);
      });
  };
  const sizes = new ResizeObserver(fit);

  // Monaco colours a space as one that never breaks, so a long line would be cut inside a word.
  const colored = async (rows: string[]): Promise<string[]> => {
    const model = editor.getModel();
    if (!model || !rows.length) return [];
    const html = await monaco.editor.colorize(rows.join("\n"), model.getLanguageId(), {
      tabSize: model.getOptions().tabSize,
    });
    return html.replaceAll(/\u00a0|&nbsp;|&#160;/g, " ").split("<br/>");
  };

  const zoneOf = ({ change, from, html }: Drawing): Placed => {
    const { newEnd, newStart, oldEnd } = change;
    const domNode = rowOf("monaco-edit-zone");
    const body = rowOf("monaco-edit-body");
    const numbers = rowOf("monaco-edit-numbers");
    const { lineNumbersLeft, lineNumbersWidth } = editor.getLayoutInfo();
    const height = editor.getOption(monaco.editor.EditorOption.lineHeight);
    for (let at = newStart; at < newEnd; at++) {
      const row = rowOf("monaco-edit-row");
      row.innerHTML = html[at] ?? "";
      row.style.minHeight = `${height}px`;
      const number = rowOf("monaco-edit-number");
      number.textContent = `${from + at}`;
      number.style.height = `${height}px`;
      number.style.width = `${lineNumbersLeft + lineNumbersWidth}px`;
      body.append(row);
      numbers.append(number);
    }
    domNode.append(body);
    for (const node of [body, numbers]) {
      editor.applyFontInfo(node);
      node.style.lineHeight = `${height}px`;
    }
    const heightInPx = (newEnd - newStart) * height;
    const zone = { afterLineNumber: from + oldEnd - 1, domNode, heightInPx, marginDomNode: numbers };
    return { id: "", numbers, zone };
  };

  const clear = (accessor: MonacoApi.editor.IViewZoneChangeAccessor): void => {
    sizes.disconnect();
    for (const { id } of placed) accessor.removeZone(id);
    placed = [];
  };

  // Monaco draws whole lines under what a diff already colours, and a range that runs into the next line over it.
  const goneOf = ({ oldEnd, oldStart }: ReviewChange, from: number): MonacoApi.editor.IModelDeltaDecoration[] => {
    const className = "monaco-edit-gone";
    const [first, next] = [from + oldStart, from + oldEnd];
    return [
      {
        options: { className, isWholeLine: true, marginClassName: className },
        range: new monaco.Range(first, 1, next - 1, 1),
      },
      {
        options: { className, shouldFillLineOnLineBreak: true, zIndex: 1 },
        range: new monaco.Range(first, 1, next, 1),
      },
    ];
  };

  const paint = async (shown?: EditRowsShown): Promise<void> => {
    const mine = ++ticket;
    const html = await colored(shown?.rows ?? []);
    if (mine !== ticket) return;
    const { changes = [], from = 1 } = shown ?? {};
    gone.set(changes.filter(({ oldEnd, oldStart }) => oldEnd > oldStart).flatMap((change) => goneOf(change, from)));
    editor.changeViewZones((accessor) => {
      clear(accessor);
      if (!shown) return;
      placed = changes
        .filter(({ newEnd, newStart }) => newEnd > newStart)
        .map((change) => {
          const one = zoneOf({ change, from, html });
          return { ...one, id: accessor.addZone(one.zone) };
        });
    });
    for (const { zone } of placed) if (zone.domNode.firstElementChild) sizes.observe(zone.domNode.firstElementChild);
  };

  const dispose = (): void => {
    ticket += 1;
    gone.clear();
    editor.changeViewZones(clear);
  };

  return { dispose, paint };
};

export const EditRows = { attach };
