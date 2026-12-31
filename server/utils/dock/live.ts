import { randomUUID } from "node:crypto";
import type { IPty } from "node-pty";
import { Pty } from "../../../lib/pty.ts";
import type { DockKind, DockSize, DockTab } from "../../../shared/types/dock.ts";
import * as Events from "../../db/events.ts";
import { RunOutput } from "../runs/failing.ts";

export interface DockViewer {
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
}

interface Ending {
  exitCode: number;
  signal?: number;
}

export interface Live {
  tab: DockTab;
  pty: IPty;
  backlog: string;
  viewers: Set<DockViewer>;
  retitle?: ReturnType<typeof setTimeout>;
  ended?: true;
  stopping?: true;
  leaving?: true;
}

interface Kept {
  tab: Omit<DockTab, "id"> & { id?: string };
  pty: IPty;
  opening?: string;
  viewers?: Set<DockViewer>;
}

const BACKLOG = 256 * 1024;
const RETITLE_MS = 400;

const live = new Map<string, Live>();

const staying = (): Live[] => [...live.values()].filter((one) => !one.leaving);

const list = (): DockTab[] => staying().map((one) => one.tab);

const changed = (): void => Events.publish({ topic: "dock.changed", key: "", data: { tabs: list() } });

const mark = (one: Live, tab: Partial<DockTab>): void => {
  one.tab = { ...one.tab, ...tab };
  changed();
};

// The kept tail starts on a fresh line, so a replay never opens inside an escape sequence.
const kept = (backlog: string): string => {
  if (backlog.length <= BACKLOG) return backlog;
  const from = backlog.indexOf("\n", backlog.length - BACKLOG);
  return from < 0 ? "" : backlog.slice(from + 1);
};

const print = (one: Live, data: string): void => {
  one.backlog = kept(one.backlog + data);
  for (const viewer of one.viewers) viewer.send(data);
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
const endingOf = ({ stopping, backlog }: Live, { exitCode, signal }: Ending): Partial<DockTab> => {
  if (stopping) return { status: "stopped" };
  if (!exitCode && !signal) return { status: "passed" };
  return { status: "failed", failing: RunOutput.failingLines(backlog) };
};

const finish = (one: Live, ending: Ending): void => {
  one.ended = true;
  const tab = endingOf(one, ending);
  print(one, closingLine(ending));
  mark(one, tab);
};

const forget = (one: Live): void => {
  live.delete(one.tab.id);
  for (const viewer of one.viewers) viewer.close(1000, "the terminal ended");
  changed();
};

const keep = ({ tab, pty, opening = "", viewers = new Set<DockViewer>() }: Kept): DockTab => {
  const one: Live = { tab: { id: randomUUID(), ...tab }, pty, backlog: opening, viewers };
  const { id, kind } = one.tab;
  live.set(id, one);
  pty.onData((data) => {
    if (live.get(id) !== one) return;
    print(one, data);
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

const join = (id: string, viewer: DockViewer): boolean => {
  const one = live.get(id);
  if (!one) return false;
  one.viewers.add(viewer);
  if (one.backlog) viewer.send(one.backlog);
  return true;
};

const leave = (id: string, viewer: DockViewer): void => {
  live.get(id)?.viewers.delete(viewer);
};

const write = (id: string, data: string): void => {
  const one = live.get(id);
  if (!one || one.ended) return;
  one.pty.write(data);
};

const resize = (id: string, { cols, rows }: DockSize): void => {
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
  resize,
  runOf,
  shellPid,
  stop,
  write,
};
