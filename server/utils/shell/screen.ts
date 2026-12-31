import xterm from "@xterm/headless";
import type { TerminalSize } from "../../../shared/types/terminal.ts";

export interface ShellScreen {
  close: () => void;
  cursorLine: () => string;
  feed: (data: string) => void;
  isFull: () => boolean;
  onReply: (reply: (data: string) => void) => void;
  resize: (size: TerminalSize) => void;
  text: () => Promise<string>;
}

const PIPED: TerminalSize = { cols: 120, rows: 40 };
const SCROLLBACK = 20_000;

const linesOf = ({ buffer: { normal } }: xterm.Terminal): string[] => {
  const lines: string[] = [];
  for (let at = 0; at < normal.length; at += 1) {
    const line = normal.getLine(at);
    if (!line) continue;
    const text = line.translateToString(true);
    if (line.isWrapped && lines.length) lines[lines.length - 1] += text;
    else lines.push(text);
  }
  return lines;
};

const cursorLineOf = ({ buffer: { active } }: xterm.Terminal): string => {
  const pieces: string[] = [];
  for (let at = active.baseY + active.cursorY; at >= 0; at -= 1) {
    const line = active.getLine(at);
    pieces.unshift(line?.translateToString(true) ?? "");
    if (!line?.isWrapped) break;
  }
  return pieces.join("");
};

/** A command in a terminal gives its size. Without one its lines came through a pipe, so they carry no return of their own. */
const open = (size?: TerminalSize): ShellScreen => {
  const term = new xterm.Terminal({
    allowProposedApi: true,
    convertEol: !size,
    scrollback: SCROLLBACK,
    ...(size ?? PIPED),
  });
  return {
    close: () => term.dispose(),
    cursorLine: () => cursorLineOf(term),
    feed: (data) => term.write(data),
    isFull: () => term.buffer.active.type === "alternate",
    onReply: (reply) => void term.onData(reply),
    resize: ({ cols, rows }) => term.resize(cols, rows),
    text: async () => {
      await new Promise<void>((done) => term.write("", done));
      return linesOf(term).join("\n").trimEnd().replace(/^\n+/, "");
    },
  };
};

export const ShellScreen = { open };
