import xterm from "@xterm/headless";
import type { DockSize } from "../../../shared/types/dock.ts";
import { TerminalText } from "../../../shared/utils/terminal.ts";

export interface ShellPrinted {
  text: string;
  wasFullScreen: boolean;
}

export interface ShellScreen {
  feed: (data: string) => void;
  resize: (size: DockSize) => void;
  read: () => Promise<ShellPrinted>;
}

// Replies, focus reports, mouse reports, arrows and paste marks leave nothing, so gh's colour query or a menu pick never holds a command's output back.
const NOT_TEXT =
  /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1bP[^\x1b]*\x1b\\|\x1b\[M[\s\S]{3}|\x1b\[[0-?]*[ -/]*[@-~]|\x1bO[ -~]|[\x00-\x1f\x7f]/g;
const SCROLLBACK = 20_000;

const carriesText = (input: string): boolean => input.replace(NOT_TEXT, "").length > 0;

const open = ({ cols, rows }: DockSize): ShellScreen => {
  const term = new xterm.Terminal({ allowProposedApi: true, cols, rows, scrollback: SCROLLBACK });
  let wasFullScreen = false;
  term.buffer.onBufferChange(({ type }) => {
    wasFullScreen ||= type === "alternate";
  });
  const textOf = (): string => {
    const lines = TerminalText.linesOf(term.buffer.normal);
    while (lines.length && !lines.at(-1)?.trim()) lines.pop();
    return lines.join("\n");
  };
  return {
    feed: (data) => term.write(data),
    resize: (size) => term.resize(size.cols, size.rows),
    read: async () => {
      await new Promise<void>((done) => term.write("", done));
      const text = textOf();
      term.dispose();
      return { text, wasFullScreen };
    },
  };
};

export const ShellScreen = { carriesText, open };
