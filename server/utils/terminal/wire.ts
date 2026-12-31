export interface TerminalViewer {
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
}

/** What a terminal printed so far, and every page that follows it. */
export interface TerminalWire {
  close: (reason: string) => void;
  join: (viewer: TerminalViewer) => void;
  leave: (viewer: TerminalViewer) => void;
  print: (data: string) => void;
  printed: () => string;
  viewers: Set<TerminalViewer>;
}

export interface TerminalWireOptions {
  opening?: string;
  viewers?: Set<TerminalViewer>;
}

const KEPT = 256 * 1024;
const OVER = 1000;

// The kept tail starts on a fresh line, so a replay never opens inside an escape sequence.
const kept = (printed: string): string => {
  if (printed.length <= KEPT) return printed;
  const from = printed.indexOf("\n", printed.length - KEPT);
  return from < 0 ? "" : printed.slice(from + 1);
};

const open = ({ opening = "", viewers = new Set() }: TerminalWireOptions = {}): TerminalWire => {
  let printed = opening;
  return {
    close: (reason) => {
      for (const viewer of viewers) viewer.close(OVER, reason);
    },
    join: (viewer) => {
      viewers.add(viewer);
      if (printed) viewer.send(printed);
    },
    leave: (viewer) => {
      viewers.delete(viewer);
    },
    print: (data) => {
      printed = kept(printed + data);
      for (const viewer of viewers) viewer.send(data);
    },
    printed: () => printed,
    viewers,
  };
};

export const TerminalWire = { open };
