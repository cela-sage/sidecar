import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { basename } from "node:path";
import type { IPty } from "node-pty";
import z from "zod";
import { Host } from "../../lib/claude.ts";
import { Pty } from "../../lib/pty.ts";
import * as Events from "../db/events.ts";
import type { DockKind, DockSize, DockTab } from "../../shared/types/dock.ts";
import type { RunConfig } from "../../shared/types/run.ts";
import { filled } from "../../shared/utils/filled.ts";
import { RunOutput } from "./runs/failing.ts";
import { jobOf } from "./conversation/list/jobs.ts";
import { entryOf } from "./conversation/list/registry.ts";

export interface DockViewer {
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
}

export interface ShellOpening extends DockSize {
  project: string;
  folder?: string;
}

export interface SessionOpening extends DockSize {
  project: string;
  key: string;
  typed?: string;
  window?: string;
}

export interface RunOpening extends DockSize {
  project: string;
  config: RunConfig;
}

interface Ending {
  exitCode: number;
  signal?: number;
}

interface RowHooks {
  onOutput: (data: string) => void;
  onInput: (data: string) => void;
  onResize: (size: DockSize) => void;
  onExit: (ending: Ending) => void;
}

interface RowOpening extends DockSize, RowHooks {
  key: string;
  argv: [string, ...string[]];
  env?: Record<string, string>;
  folder?: string;
}

interface Live {
  tab: DockTab;
  pty: IPty;
  backlog: string;
  viewers: Set<DockViewer>;
  retitle?: ReturnType<typeof setTimeout>;
  ended?: true;
  stopping?: true;
  leaving?: true;
  row?: RowHooks;
}

const BACKLOG = 256 * 1024;
const RETITLE_MS = 400;
const TYPED_QUIET_MS = 300;
const TYPED_LATEST_MS = 5000;
// A full reset leaves xterm's cursor hidden, and a finished run hid it.
const RESET = "\x1bc\x1b[?25h";
const live = new Map<string, Live>();
const starting = new Map<string, Promise<DockTab>>();

// A detaching tab is gone to the page, so moving back attaches anew. A row is its chat's, and the dock never sees it.
const staying = (): Live[] => [...live.values()].filter((one) => !one.leaving && !one.row);

const list = (): DockTab[] => staying().map((one) => one.tab);

const changed = (): void => Events.publish({ topic: "dock.changed", key: "", data: { tabs: list() } });

// The kept tail starts on a fresh line, so a replay never opens inside an escape sequence.
const kept = (backlog: string): string => {
  if (backlog.length <= BACKLOG) return backlog;
  const from = backlog.indexOf("\n", backlog.length - BACKLOG);
  return from < 0 ? "" : backlog.slice(from + 1);
};

const retitle = (one: Live): void => {
  one.retitle = undefined;
  const title = one.pty.process;
  if (!title || title === one.tab.title) return;
  one.tab = { ...one.tab, title };
  changed();
};

const print = (one: Live, data: string): void => {
  one.backlog = kept(one.backlog + data);
  for (const viewer of one.viewers) viewer.send(data);
};

// A finished run has no prompt to come back to, so a blinking cursor and no last line read as a hang.
const closingLine = ({ exitCode, signal }: Ending): string =>
  `\x1b[0m\r\n\x1b[2mProcess finished with ${signal ? `signal ${signal}` : `exit code ${exitCode}`}\x1b[0m\x1b[?25l`;

// A run keeps its tab and output once it exits. node-pty reports a killed process as exit code 0 with the signal beside it.
const finish = (one: Live, ending: Ending): void => {
  one.ended = true;
  if (one.stopping) one.tab = { ...one.tab, status: "stopped" };
  else if (ending.exitCode === 0 && !ending.signal) one.tab = { ...one.tab, status: "passed" };
  else one.tab = { ...one.tab, status: "failed", failing: RunOutput.failingLines(one.backlog) };
  print(one, closingLine(ending));
};

const forget = (one: Live): void => {
  live.delete(one.tab.id);
  for (const viewer of one.viewers) viewer.close(1000, "the terminal ended");
  if (!one.row) changed();
};

export interface TabsKeepOptions {
  tab: DockTab;
  pty: IPty;
  viewers?: Set<DockViewer>;
}

const keep = ({ tab, pty, viewers = new Set<DockViewer>() }: TabsKeepOptions): DockTab => {
  const one: Live = { tab, pty, backlog: "", viewers };
  live.set(tab.id, one);
  pty.onData((data) => {
    if (live.get(tab.id) !== one) return;
    print(one, data);
    if (tab.kind === "shell" && !one.retitle) one.retitle = setTimeout(() => retitle(one), RETITLE_MS);
  });
  pty.onExit((ending) => {
    clearTimeout(one.retitle);
    if (live.get(tab.id) !== one) return;
    if (tab.kind !== "run") return forget(one);
    finish(one, ending);
    changed();
  });
  changed();
  return tab;
};

// An Enter typed into a permission prompt or a question picks its first option, so nothing is typed while one is open.
const isWaiting = (key: string): boolean => entryOf(key)?.status === "waiting";

export interface TabsTypeInOptions {
  pty: IPty;
  line: string;
  isSafe?: () => boolean;
}

// `claude attach` keeps what is typed while a stopped session starts, so the line goes in once the attach has drawn.
const typeIn = ({ pty, line, isSafe = () => true }: TabsTypeInOptions): void => {
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => {
    clearTimeout(quiet);
    clearTimeout(latest);
    heard.dispose();
    ended.dispose();
  };
  const type = (): void => {
    stop();
    if (isSafe()) pty.write(`${line}\r`);
  };
  const latest = setTimeout(type, TYPED_LATEST_MS);
  const heard = pty.onData(() => {
    clearTimeout(quiet);
    quiet = setTimeout(type, TYPED_QUIET_MS);
  });
  const ended = pty.onExit(stop);
};

const shell = ({ project, folder, cols, rows }: ShellOpening): DockTab => {
  const file = process.env.SHELL || "/bin/zsh";
  const cwd = folder && existsSync(folder) ? folder : homedir();
  const pty = Pty.spawn({ file, args: ["-l"], cwd, cols, rows });
  return keep({ tab: { id: randomUUID(), project, kind: "shell", title: basename(file) }, pty });
};

const holding = (key: string): Live | undefined => staying().find((one) => one.tab.key === key);

// A command or the user asking for a tab the dock attached by itself makes it theirs, so it no longer lets go on a move.
const claim = (one: Live): void => {
  one.tab = { ...one.tab, window: undefined };
  changed();
};

const session = ({ project, key, cols, rows, typed, window }: SessionOpening): DockTab => {
  const held = holding(key);
  if (held) {
    if (held.tab.window && !window) claim(held);
    if (typed && !held.ended && !isWaiting(key)) held.pty.write(`${typed}\r`);
    return held.tab;
  }
  const pty = Pty.spawn({ file: Host.binary(), args: ["attach", jobOf(key)], cwd: homedir(), cols, rows });
  if (typed) typeIn({ pty, line: typed, isSafe: () => !isWaiting(key) });
  return keep({
    tab: { id: randomUUID(), project, kind: "session", title: key, key, ...filled({ window }) },
    pty,
  });
};

const runOf = (project: string, config: string): Live | undefined =>
  [...live.values()].find((one) => one.tab.project === project && one.tab.config === config);

const stopping = async (one: Live): Promise<void> => {
  if (one.ended) return;
  one.stopping = true;
  await Pty.interrupt(one.pty);
};

// A rerun takes the old run's tab and viewers, and waits for it to end so a dev server's port is free again.
const rerun = async ({ project, config, cols, rows }: RunOpening): Promise<DockTab> => {
  const before = runOf(project, config.id);
  if (before) await stopping(before);
  for (const viewer of before?.viewers ?? []) viewer.send(RESET);
  const file = process.env.SHELL || "/bin/zsh";
  const cwd = existsSync(config.folder) ? config.folder : homedir();
  const pty = Pty.spawn({ file, args: ["-l", "-c", config.command], cwd, cols, rows });
  const tab: DockTab = {
    id: before?.tab.id ?? randomUUID(),
    project,
    kind: "run",
    title: config.name,
    config: config.id,
    status: "running",
  };
  return keep({ tab, pty, viewers: before?.viewers });
};

const run = (opening: RunOpening): Promise<DockTab> => {
  const at = `${opening.project}\n${opening.config.id}`;
  const pending = starting.get(at) ?? rerun(opening).finally(() => starting.delete(at));
  starting.set(at, pending);
  return pending;
};

const row = ({ key, argv: [file, ...args], env, folder, cols, rows, ...hooks }: RowOpening): string => {
  const cwd = folder && existsSync(folder) ? folder : homedir();
  const pty = Pty.spawn({ file, args, env, cwd, cols, rows });
  const tab: DockTab = { id: randomUUID(), project: "", kind: "run", title: key, key };
  const one: Live = { tab, pty, backlog: "", viewers: new Set(), row: hooks };
  live.set(tab.id, one);
  pty.onData((data) => {
    hooks.onOutput(data);
    print(one, data);
  });
  pty.onExit((ending) => {
    one.ended = true;
    hooks.onExit(ending);
  });
  return tab.id;
};

const stop = async (id: string): Promise<boolean> => {
  const one = live.get(id);
  if (one?.tab.kind !== "run") return false;
  await stopping(one);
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
    await stopping(one);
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
  one.row?.onInput(data);
  one.pty.write(data);
};

const resize = (id: string, { cols, rows }: DockSize): void => {
  const one = live.get(id);
  if (!one || one.ended) return;
  one.row?.onResize({ cols, rows });
  one.pty.resize(cols, rows);
};

/** How big a terminal may be drawn. */
export const TerminalSize = z.object({
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300),
}) satisfies z.ZodType<DockSize>;

export const DockTabs = { close, isWaiting, join, leave, list, resize, row, run, session, shell, stop, write };
