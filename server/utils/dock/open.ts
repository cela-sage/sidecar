import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { basename } from "node:path";
import type { IPty } from "node-pty";
import { Host } from "../../../lib/claude.ts";
import { Env } from "../../../lib/env.ts";
import { Pace } from "../../../lib/pace.ts";
import { Pty } from "../../../lib/pty.ts";
import type { DockSize, DockTab } from "../../../shared/types/dock.ts";
import type { RunConfig } from "../../../shared/types/run.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { jobOf } from "../conversation/list/jobs.ts";
import { entryOf } from "../conversation/list/registry.ts";
import { Terminals, type RowHooks } from "./live.ts";

interface ShellOpening extends DockSize {
  project: string;
  folder?: string;
}

interface SessionOpening extends DockSize {
  project: string;
  key: string;
  typed?: string;
  window?: string;
}

interface RunOpening extends DockSize {
  project: string;
  config: RunConfig;
}

interface RowOpening extends DockSize, RowHooks {
  key: string;
  argv: [string, ...string[]];
  env?: Record<string, string>;
  folder?: string;
}

const TYPED_QUIET_MS = 300;
const TYPED_LATEST_MS = 5000;
// A full reset leaves xterm's cursor hidden, and a finished run hid it.
const RESET = "\x1bc\x1b[?25h";

const starting = Pace.shared<DockTab>();

const folderOr = (folder?: string): string => (folder && existsSync(folder) ? folder : homedir());

// An Enter typed into a permission prompt or a question picks its first option, so nothing is typed while one is open.
const isWaiting = (key: string): boolean => entryOf(key)?.status === "waiting";

// `claude attach` keeps what is typed while a stopped session starts, so the line goes in once the attach has drawn.
const typeIn = (pty: IPty, { key, typed }: { key: string; typed: string }): void => {
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => {
    clearTimeout(quiet);
    clearTimeout(latest);
    heard.dispose();
    ended.dispose();
  };
  const type = (): void => {
    stop();
    if (!isWaiting(key)) pty.write(`${typed}\r`);
  };
  const latest = setTimeout(type, TYPED_LATEST_MS);
  const heard = pty.onData(() => {
    clearTimeout(quiet);
    quiet = setTimeout(type, TYPED_QUIET_MS);
  });
  const ended = pty.onExit(stop);
};

const shell = ({ project, folder, cols, rows }: ShellOpening): DockTab => {
  const file = Env.machine.shell;
  const pty = Pty.spawn({ file, args: ["-l"], cwd: folderOr(folder), cols, rows });
  return Terminals.keep({ tab: { project, kind: "shell", title: basename(file) }, pty });
};

// A command or the user asking for a tab the dock attached by itself makes it theirs, so it no longer lets go on a move.
const session = ({ project, key, cols, rows, typed, window }: SessionOpening): DockTab => {
  const held = Terminals.holding(key);
  if (held) {
    if (held.tab.window && !window) Terminals.mark(held, { window: undefined });
    if (typed && !held.ended && !isWaiting(key)) held.pty.write(`${typed}\r`);
    return held.tab;
  }
  const pty = Pty.spawn({ file: Host.binary(), args: ["attach", jobOf(key)], cwd: homedir(), cols, rows });
  if (typed) typeIn(pty, { key, typed });
  return Terminals.keep({ tab: { project, kind: "session", title: key, key, ...filled({ window }) }, pty });
};

// A rerun takes the old run's tab and viewers, and waits for it to end so a dev server's port is free again.
const rerun = async ({ project, config, cols, rows }: RunOpening): Promise<DockTab> => {
  const before = Terminals.runOf(project, config.id);
  if (before) await Terminals.end(before);
  for (const viewer of before?.viewers ?? []) viewer.send(RESET);
  const args = ["-l", "-c", config.command];
  const pty = Pty.spawn({ file: Env.machine.shell, args, cwd: folderOr(config.folder), cols, rows });
  return Terminals.keep({
    tab: {
      ...filled({ id: before?.tab.id }),
      project,
      kind: "run",
      title: config.name,
      config: config.id,
      status: "running",
    },
    pty,
    viewers: before?.viewers,
  });
};

const run = (opening: RunOpening): Promise<DockTab> =>
  starting(`${opening.project}\n${opening.config.id}`, () => rerun(opening));

const row = ({ key, argv: [file, ...args], env, folder, cols, rows, ...hooks }: RowOpening): string => {
  const pty = Pty.spawn({ file, args, env, cwd: folderOr(folder), cols, rows });
  return Terminals.keepRow({ tab: { project: "", kind: "run", title: key, key }, pty, row: hooks });
};

/** The ways a terminal is started: a shell, an attached conversation, a run or a command of the chat. */
export const DockOpening = { isWaiting, row, run, session, shell };
