import type { TerminalSize } from "../../../shared/types/terminal.ts";
import { type TerminalViewer, TerminalWire } from "../terminal/wire.ts";
import { ShellAsking } from "./asking.ts";
import { ShellProcess, type ShellStarting } from "./process.ts";
import { ShellScreen } from "./screen.ts";

export interface ShellTerminal {
  close: () => void;
  join: (viewer: TerminalViewer) => void;
  leave: (viewer: TerminalViewer) => void;
  process: ShellProcess;
  resize: (size: TerminalSize) => void;
  screen: ShellScreen;
  write: (data: string) => void;
}

export interface ShellTerminalOptions extends ShellStarting {
  id: string;
  onAsking: (isAsking: boolean) => void;
}

const SIZE: TerminalSize = { cols: 80, rows: 20 };

/** A command in a terminal of its own, with the pages that show it and what they type. */
const open = ({ id, onAsking, onOutput, ...starting }: ShellTerminalOptions): ShellTerminal => {
  const screen = ShellScreen.open(SIZE);
  const wire = TerminalWire.open();
  const process = ShellProcess.open({
    ...starting,
    onOutput: (data) => {
      screen.feed(data);
      wire.print(data);
      asking.heard();
      onOutput(data);
    },
    size: SIZE,
  });
  const asking = ShellAsking.open({ id, onChange: onAsking, pid: process.pid, screen });
  screen.onReply(process.write);
  return {
    close: () => {
      asking.close();
      wire.close("the command ended");
    },
    join: wire.join,
    leave: wire.leave,
    process,
    resize: (size) => {
      process.resize(size);
      screen.resize(size);
    },
    screen,
    write: (data) => {
      asking.typed(data);
      process.write(data);
    },
  };
};

export const ShellTerminal = { open };
