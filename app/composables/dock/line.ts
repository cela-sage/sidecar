import type { IDisposable, Terminal } from "@xterm/xterm";
import type { ShallowRef } from "vue";

export const DockKey = {
  enter: "\r",
  escape: "\x1b",
  interrupt: "\x03",
  killLine: "\x15",
  literal: "\x16",
  tab: "\t",
} as const;

export interface DockLine {
  isEmpty: () => boolean;
  ran: (command: string) => void;
  seen: readonly string[];
  track: (data: string) => void;
}

const ERASES = new Set(["\b", "\x17", "\x7f"]);
const MOST_SEEN = 60;

/** Follows the keys, because only they tell a line with nothing on it from one that ends in a space. */
export const useDockLine = (term: ShallowRef<Terminal | undefined>): DockLine => {
  const seen: string[] = [];
  let entered: IDisposable | undefined;
  let started: string | undefined;
  let last = "";

  const here = (): string => {
    const buffer = term.value?.buffer.active;
    return buffer ? `${buffer.baseY + buffer.cursorY}:${buffer.cursorX}` : "";
  };

  const above = (): string => {
    const buffer = term.value?.buffer.active;
    if (buffer?.type !== "normal") return "";
    const to = buffer.baseY + buffer.cursorY;
    let from = to - 1;
    while (from > 0 && buffer.getLine(from)?.isWrapped) from -= 1;
    return TerminalPage.linesOf(buffer, { from, to }).join("");
  };

  const remember = (line: string): void => {
    if (line) seen.push(line);
    if (seen.length > MOST_SEEN) seen.shift();
  };

  // The last keys can still be on their way when Enter is pressed, so the line is whole only once the shell leaves it.
  const keepEntered = (): void => {
    entered?.dispose();
    entered = term.value?.onLineFeed(() => {
      entered?.dispose();
      remember(above());
    });
  };

  // A shell takes a paste as one piece only at its prompt, so what is typed into a program, a password too, is not kept.
  const track = (data: string): void => {
    if (TerminalPage.isReport(data)) return;
    if (data === DockKey.enter && term.value?.modes.bracketedPasteMode) keepEntered();
    const isDone = data.endsWith(DockKey.enter) || data === DockKey.interrupt || data === DockKey.killLine;
    started = isDone ? undefined : (started ?? here());
    last = data;
  };

  const ran = (command: string): void => {
    remember(command);
    started = undefined;
  };

  const isEmpty = (): boolean => !started || (started === here() && ERASES.has(last));

  return { isEmpty, ran, seen, track };
};
