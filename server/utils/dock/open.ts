import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { basename } from "node:path";
import type { IPty } from "node-pty";
import { Host } from "../../../lib/claude.ts";
import { Env } from "../../../lib/env.ts";
import { Pace } from "../../../lib/pace.ts";
import { Pty } from "../../../lib/pty.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { DockTab } from "../../../shared/types/dock.ts";
import type { RunConfig } from "../../../shared/types/run.ts";
import type { TerminalSize } from "../../../shared/types/terminal.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { hasJob, heldJobOf, jobOf } from "../conversation/list/jobs.ts";
import { entryOf } from "../conversation/list/registry.ts";
import { SuggestionHint } from "../suggestion/hint.ts";
import { Terminals } from "./live.ts";

interface ShellOpening extends TerminalSize {
  project: string;
  folder?: string;
}

interface SessionOpening extends TerminalSize {
  project: string;
  key: string;
  typed?: string;
}

interface RunOpening extends TerminalSize {
  project: string;
  config: RunConfig;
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
  const number = Terminals.freeNumber(project);
  const tab = { project, kind: "shell" as const, title: basename(file), number };
  return Terminals.keep({ tab, pty, opening: SuggestionHint.line() });
};

const session = ({ project, key, cols, rows, typed }: SessionOpening): DockTab => {
  const held = Terminals.holding(key);
  if (held) {
    if (typed && !held.ended && !isWaiting(key)) held.pty.write(`${typed}\r`);
    return held.tab;
  }
  if (!heldJobOf(key) && !hasJob(key)) throw new Refusal("It runs in a terminal of your own, so look for it there");
  const pty = Pty.spawn({ file: Host.binary(), args: ["attach", jobOf(key)], cwd: homedir(), cols, rows });
  if (typed) typeIn(pty, { key, typed });
  return Terminals.keep({ tab: { project, kind: "session", title: key, key }, pty });
};

const rerun = async ({ project, config, cols, rows }: RunOpening): Promise<DockTab> => {
  const before = Terminals.runOf(project, config.id);
  if (before) await Terminals.end(before);
  before?.wire.print(RESET);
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
    viewers: before?.wire.viewers,
  });
};

const run = (opening: RunOpening): Promise<DockTab> =>
  starting(`${opening.project}\n${opening.config.id}`, () => rerun(opening));

export const DockOpening = { isWaiting, run, session, shell };
