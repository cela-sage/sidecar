interface PrintedLine {
  isWrapped: boolean;
  translateToString: (trimRight?: boolean) => string;
}

export interface PrintedBuffer {
  length: number;
  getLine: (at: number) => PrintedLine | undefined;
}

/** The lines a terminal printed, where one that the terminal's width had cut in two is whole again. */
const linesOf = (buffer: PrintedBuffer): string[] => {
  const lines: string[] = [];
  for (let at = 0; at < buffer.length; at += 1) {
    const line = buffer.getLine(at);
    if (!line) continue;
    const text = line.translateToString(true);
    if (line.isWrapped && lines.length) lines[lines.length - 1] += text;
    else lines.push(text);
  }
  return lines;
};

export const TerminalText = { linesOf };
