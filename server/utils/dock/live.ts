import { randomUUID } from "node:crypto";
import type { IPty } from "node-pty";
import { Pty } from "../../../lib/pty.ts";
import type { DockKind, DockTab } from "../../../shared/types/dock.ts";
import type { TerminalSize } from "../../../shared/types/terminal.ts";
import * as Events from "../../db/events.ts";
import { RunOutput } from "../runs/failing.ts";
import { type TerminalViewer, TerminalWire } from "../terminal/wire.ts";

interface Ending {
  exitCode: number;
  signal?: number;
}

export interface Live {
  tab: DockTab;
  pty: IPty;
  wire: TerminalWire;
  retitle?: ReturnType<typeof setTimeout>;
  ended?: true;
  stopping?: true;
  leaving?: true;
}

interface Kept {
  tab: Omit<DockTab, "id"> & { id?: string };
  pty: IPty;
  opening?: string;
  viewers?: Set<TerminalViewer>;
}

const RETITLE_MS = 400;

const live = new Map<string, Live>();

const staying = (): Live[] => [...live.values()].filter((one) => !one.leaving);

const list = (): DockTab[] => staying().map((one) => one.tab);

const changed = (): void => Events.publish({ topic: "dock.changed", key: "", data: { tabs: list() } });

const mark = (one: Live, tab: Partial<DockTab>): void => {
  one.tab = { ...one.tab, ...tab };
  changed();
};

const retitle = (one: Live): void => {
  one.retitle = undefined;
  const title = one.pty.process;
  if (title && title !== one.tab.title) mark(one, { title });
};

// A finished run has no prompt to come back to, so a blinking cursor and no last line read as a hang.
const closingLine = ({ exitCode, signal }: Ending): string =>
  `\x1b[0m\r\n\x1b[2mProcess finished with ${signal ? `signal ${signal}` : `exit code ${exitCode}`}\x1b[0m\x1b[?25l`;

// node-pty reports a killed process as exit code 0 with the signal beside it.
const endingOf = ({ stopping, wire }: Live, { exitCode, signal }: Ending): Partial<DockTab> => {
  if (stopping) return { status: "stopped" };
  if (!exitCode && !signal) return { status: "passed" };
  return { status: "failed", failing: RunOutput.failingLines(wire.printed()) };
};

const finish = (one: Live, ending: Ending): void => {
  one.ended = true;
  const tab = endingOf(one, ending);
  one.wire.print(closingLine(ending));
  mark(one, tab);
};

const forget = (one: Live): void => {
  live.delete(one.tab.id);
  one.wire.close("the terminal ended");
  changed();
};

const keep = ({ tab, pty, opening, viewers }: Kept): DockTab => {
  const wire = TerminalWire.open({ opening, viewers });
  const one: Live = { tab: { id: randomUUID(), ...tab }, pty, wire };
  const { id, kind } = one.tab;
  live.set(id, one);
  pty.onData((data) => {
    if (live.get(id) !== one) return;
    wire.print(data);
    if (kind === "shell") one.retitle ??= setTimeout(() => retitle(one), RETITLE_MS);
  });
  pty.onExit((ending) => {
    clearTimeout(one.retitle);
    if (live.get(id) !== one) return;
    if (kind === "run") finish(one, ending);
    else forget(one);
  });
  changed();
  return one.tab;
};

const end = async (one: Live): Promise<void> => {
  if (one.ended) return;
  one.stopping = true;
  await Pty.interrupt(one.pty);
};

const stop = async (id: string): Promise<boolean> => {
  const one = live.get(id);
  if (one?.tab.kind !== "run") return false;
  await end(one);
  return true;
};

// A session is detached, never killed, so its conversation keeps running.
const CLOSE: Record<DockKind, (one: Live) => Promise<void>> = {
  shell: async (one) => one.pty.kill(),
  session: (one) => {
    one.leaving = true;
    changed();
    return Pty.detach(one.pty);
  },
  run: async (one) => {
    await end(one);
    forget(one);
  },
};

const close = async (id: string): Promise<boolean> => {
  const one = live.get(id);
  if (!one) return false;
  if (!one.leaving) await CLOSE[one.tab.kind](one);
  return true;
};

const join = (id: string, viewer: TerminalViewer): boolean => {
  const one = live.get(id);
  if (!one) return false;
  one.wire.join(viewer);
  return true;
};

const leave = (id: string, viewer: TerminalViewer): void => {
  live.get(id)?.wire.leave(viewer);
};

const write = (id: string, data: string): void => {
  const one = live.get(id);
  if (!one || one.ended) return;
  one.pty.write(data);
};

const resize = (id: string, { cols, rows }: TerminalSize): void => {
  const one = live.get(id);
  if (!one || one.ended) return;
  one.pty.resize(cols, rows);
};

const holding = (key: string): Live | undefined => staying().find((one) => one.tab.key === key);

const runOf = (project: string, config: string): Live | undefined =>
  [...live.values()].find((one) => one.tab.project === project && one.tab.config === config);

const freeNumber = (project: string): number => {
  const mine = staying().filter(({ tab }) => tab.project === project && tab.kind === "shell");
  const taken = new Set(mine.map(({ tab }) => tab.number));
  let number = 1;
  while (taken.has(number)) number += 1;
  return number;
};

const pids = (): number[] => [...live.values()].filter(({ ended }) => !ended).map(({ pty }) => pty.pid);

const shellPid = (id: string): number | undefined => {
  const one = live.get(id);
  return one?.tab.kind === "shell" ? one.pty.pid : undefined;
};

export const Terminals = {
  close,
  end,
  freeNumber,
  holding,
  join,
  keep,
  leave,
  list,
  pids,
  resize,
  runOf,
  shellPid,
  stop,
  write,
};
