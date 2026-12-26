import xterm from "@xterm/headless";

export interface ShellScreen {
  feed: (data: string) => void;
  /** What it shows by now, with every line whole. */
  text: () => Promise<string>;
  close: () => void;
}

const SIZE = { cols: 120, rows: 40, scrollback: 20_000 };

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

/** Reads what a command prints as a terminal would show it, so a progress bar is one line and colours leave nothing. */
const open = (): ShellScreen => {
  const term = new xterm.Terminal({ allowProposedApi: true, convertEol: true, ...SIZE });
  return {
    close: () => term.dispose(),
    feed: (data) => term.write(data),
    text: async () => {
      await new Promise<void>((done) => term.write("", done));
      return linesOf(term).join("\n").trimEnd().replace(/^\n+/, "");
    },
  };
};

export const ShellScreen = { open };
