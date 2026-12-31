import type { IBuffer, IDisposable, IMarker, Terminal } from "@xterm/xterm";
import type { ShallowRef } from "vue";

export interface DockCommand {
  from: number;
  name: string;
  printed: () => string;
  to: number;
}

export interface DockCommands {
  at: (row: number) => DockCommand | undefined;
}

interface Prompt {
  start: IMarker;
  typed?: { column: number; row: number };
}

interface Entered {
  end?: IMarker;
  name: string;
  output: IMarker;
  start: IMarker;
}

type Param = number | number[] | undefined;

const PASTE_MODE = 2004;
const WHOLE_SCREEN = 2;
const RIGHT_PROMPT = /\s{3,}.*$/;

const rowOf = ({ baseY, cursorY }: IBuffer): number => baseY + cursorY;

/** Tells each command's rows apart, by the paste mode a shell turns on at its prompt and off once the line is entered. */
export const useDockCommands = (term: ShallowRef<Terminal | undefined>): DockCommands => {
  const follows: IDisposable[] = [];
  let entered: Entered[] = [];
  let prompt: Prompt | undefined;
  let wiped: IMarker | undefined;

  const normal = (): IBuffer | undefined => {
    const buffer = term.value?.buffer.active;
    return buffer?.type === "normal" ? buffer : undefined;
  };

  const nameOf = ({ start, typed }: Prompt, output: IMarker): string => {
    const buffer = normal();
    if (!buffer) return "";
    const rows = { column: typed?.column, from: start.line + (typed?.row ?? 0), to: output.line };
    const lines = TerminalPage.linesOf(buffer, rows).map((line) => line.replace(RIGHT_PROMPT, ""));
    return oneLine((typed ? lines : lines.slice(-1)).join(" "));
  };

  // zsh turns the mode on after it drew the prompt, over rows it first wiped, and the other shells before they draw.
  const comeBack = (buffer: IBuffer): void => {
    const drawn = buffer.cursorX && !wiped?.isDisposed ? wiped : undefined;
    const start = drawn ?? term.value?.registerMarker(0);
    wiped = undefined;
    if (!start) return;
    const before = entered.at(-1);
    if (before) before.end ??= start;
    prompt = { start };
    if (buffer.cursorX) typed();
  };

  const enter = (buffer: IBuffer): void => {
    const below = buffer.cursorX ? 1 : 0;
    const output = prompt && term.value?.registerMarker(below);
    if (!prompt || !output) return;
    const { start } = prompt;
    entered = entered.filter(({ end }) => !end?.isDisposed);
    entered.push({ name: nameOf(prompt, output), output, start });
    prompt = undefined;
  };

  const typed = (): void => {
    const buffer = normal();
    if (!buffer || !prompt || prompt.typed) return;
    prompt.typed = { column: buffer.cursorX, row: rowOf(buffer) - prompt.start.line };
  };

  const clear = (buffer: IBuffer): void => {
    entered = entered.filter(({ start }) => start.line < buffer.baseY);
    const start = prompt && term.value?.registerMarker(0);
    if (start) prompt = { start };
  };

  const wipe = ([how = 0]: Param[]): boolean => {
    const buffer = normal();
    if (!buffer) return false;
    if (how === WHOLE_SCREEN || (!how && !buffer.cursorX && !buffer.cursorY)) clear(buffer);
    else if (!how && !prompt) {
      wiped?.dispose();
      wiped = term.value?.registerMarker(0);
    }
    return false;
  };

  const pickedIn = (from: number, to: number): string => {
    const range = term.value?.getSelectionPosition();
    return range && range.start.y >= from && range.end.y < to ? (term.value?.getSelection() ?? "") : "";
  };

  // A row that left the scrollback is at -1, so a long output goes on from the first row still there.
  const at = (row: number): DockCommand | undefined => {
    const buffer = normal();
    const one = buffer && entered.findLast(({ start }) => start.line <= row);
    if (!one) return undefined;
    const from = Math.max(0, one.start.line);
    const output = Math.max(0, one.output.line);
    const to = one.end?.line ?? rowOf(buffer) + (buffer.cursorX ? 1 : 0);
    if (row >= to || output >= to) return undefined;
    const printed = (): string =>
      pickedIn(from, to) || TerminalPage.linesOf(buffer, { from: output, to }).join("\n").trimEnd();
    return { from, name: one.name, printed, to };
  };

  const forget = (): boolean => {
    entered = [];
    prompt = undefined;
    return false;
  };

  onMounted(() => {
    const open = term.value;
    if (!open) return;
    const onMode = (final: "h" | "l", act: (buffer: IBuffer) => void): IDisposable =>
      open.parser.registerCsiHandler({ final, prefix: "?" }, (params) => {
        const buffer = normal();
        if (buffer && params.includes(PASTE_MODE)) act(buffer);
        return false;
      });
    follows.push(
      onMode("h", comeBack),
      onMode("l", enter),
      open.parser.registerCsiHandler({ final: "J" }, wipe),
      open.parser.registerEscHandler({ final: "c" }, forget),
      open.onData((data) => {
        if (!TerminalPage.isReport(data)) typed();
      }),
    );
  });

  onBeforeUnmount(() => {
    for (const one of follows) one.dispose();
  });

  return { at };
};
