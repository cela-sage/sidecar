import "@xterm/xterm/css/xterm.css";
import { Unicode11Addon } from "@xterm/addon-unicode11";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import { ref, type Ref } from "vue";

export interface ShellTerminal {
  host: HTMLElement;
  rows: Ref<number>;
  cell: Ref<number>;
  isFocused: Ref<boolean>;
  isEnded: Ref<boolean>;
  focus: () => void;
  fit: () => void;
  text: () => string;
}

export interface ShellOpening {
  id: string;
  tab: string;
  isReattach: boolean;
  onLeft: () => void;
}

interface Held extends ShellTerminal {
  term: Terminal;
  socket: WebSocket;
}

const ROWS = 24;
const FEWEST_ROWS = 6;
const FONT_SIZE = 12.5;
const LINE_HEIGHT = 1.2;
// xterm's answers to a program's queries: colours, device attributes, cursor position and mode reports.
const REPLY = /^(?:\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1bP[^\x1b]*\x1b\\|\x1b\[[?>=]?[\d;]*\$?[cRny])+$/;

const kept = new Map<string, Held>();

const shownRows = ({ buffer }: Terminal): number => {
  const { active } = buffer;
  if (active.type === "alternate" || active.baseY > 0) return ROWS;
  return Math.max(FEWEST_ROWS, Math.min(ROWS, active.cursorY + 1));
};

const textOf = ({ buffer }: Terminal): string => {
  const { normal } = buffer;
  const lines: string[] = [];
  for (let at = 0; at < normal.length; at += 1) {
    const line = normal.getLine(at);
    if (!line) continue;
    const text = line.translateToString(true);
    if (line.isWrapped && lines.length) lines[lines.length - 1] += text;
    else lines.push(text);
  }
  return lines.join("\n").trimEnd();
};

// Keys go to the prompt until a click, so a move or the wheel over a mouse-tracking program sends nothing, while its queries still get their answers.
const open = ({ id, tab, isReattach, onLeft }: ShellOpening, parent: HTMLElement): ShellTerminal => {
  const found = kept.get(id);
  if (found) return found;
  const host = document.createElement("div");
  host.className = "shell-terminal";
  parent.append(host);
  const term = new Terminal({
    allowProposedApi: true,
    cursorBlink: false,
    cursorInactiveStyle: "outline",
    cursorStyle: "block",
    fontFamily: getComputedStyle(parent).fontFamily,
    fontSize: FONT_SIZE,
    lineHeight: LINE_HEIGHT,
    macOptionIsMeta: true,
    rows: ROWS,
    theme: TerminalPage.themeOf(parent, "canvas"),
  });
  const fitter = new FitAddon();
  term.loadAddon(fitter);
  term.loadAddon(new Unicode11Addon());
  term.unicode.activeVersion = "11";
  term.open(host);

  const rows = ref(FEWEST_ROWS);
  const cell = ref(18);
  const isFocused = ref(false);
  const isEnded = ref(false);
  let isKeyed = false;
  let isReplaying = isReattach;
  const socket = new WebSocket(TerminalPage.socketUrl(tab));
  const send = (message: object): void => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
  const fit = (): void => {
    const cols = fitter.proposeDimensions()?.cols;
    if (cols && cols !== term.cols) term.resize(cols, ROWS);
    cell.value = (term.element?.querySelector(".xterm-screen")?.clientHeight ?? 0) / ROWS || cell.value;
  };
  socket.addEventListener("open", () => send({ kind: "resize", cols: term.cols, rows: ROWS }));
  socket.addEventListener("message", (event: MessageEvent<string>) => {
    term.write(event.data, () => {
      isReplaying = false;
      rows.value = shownRows(term);
    });
  });
  term.onData((data) => {
    const isReply = REPLY.test(data);
    if (isReply ? !isReplaying : isKeyed) send({ kind: "input", data });
  });
  term.onBinary((data) => {
    if (isKeyed) send({ kind: "input", data });
  });
  term.onResize(({ cols }) => send({ kind: "resize", cols, rows: ROWS }));
  term.attachCustomKeyEventHandler((event) => !TerminalPage.isDockKey(event));
  term.attachCustomWheelEventHandler(() => isKeyed);
  term.textarea?.addEventListener("focus", () => {
    isKeyed = true;
    isFocused.value = true;
  });
  term.textarea?.addEventListener("blur", () => {
    isFocused.value = false;
    void nextTick(() => {
      if (document.activeElement === document.body && !isEnded.value) onLeft();
    });
  });
  fit();
  const one: Held = {
    term,
    socket,
    host,
    rows,
    cell,
    isFocused,
    isEnded,
    focus: () => term.focus(),
    fit,
    text: () => textOf(term),
  };
  kept.set(id, one);
  return one;
};

const of = (id = ""): ShellTerminal | undefined => kept.get(id);

const end = (id: string, exit: number): void => {
  const one = kept.get(id);
  if (!one || one.isEnded.value) return;
  one.isEnded.value = true;
  one.term.options.disableStdin = true;
  one.term.write(`\x1b[0m\r\n\x1b[2mProcess finished with exit code ${exit}\x1b[0m\x1b[?25l`, () => {
    one.rows.value = shownRows(one.term);
  });
};

const drop = (id: string): void => {
  const one = kept.get(id);
  if (!one) return;
  kept.delete(id);
  one.socket.close();
  one.term.dispose();
  one.host.remove();
};

const colsFor = (width: number): number => {
  const context = document.createElement("canvas").getContext("2d");
  if (!context || !width) return 80;
  context.font = `${FONT_SIZE}px ${getComputedStyle(document.documentElement).getPropertyValue("--font-mono") || "monospace"}`;
  return Math.max(20, Math.floor(width / context.measureText("W").width));
};

export const ShellTerminals = { colsFor, drop, end, of, open };
