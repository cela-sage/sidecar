import { spawn, type ChildProcess } from "node:child_process";
import { constants } from "node:os";
import { basename } from "node:path";
import { Env } from "../../../lib/env.ts";
import { Pace } from "../../../lib/pace.ts";
import { Pty } from "../../../lib/pty.ts";
import type { TerminalSize } from "../../../shared/types/terminal.ts";
import { filled } from "../../../shared/utils/filled.ts";

export interface ShellStarting {
  command: string;
  env?: Record<string, string>;
  folder: string;
  onOutput: (data: string) => void;
}

export interface ShellOpening extends ShellStarting {
  size: TerminalSize;
}

export interface ShellProcess {
  ended: Promise<number>;
  pid?: number;
  stop: (isForced?: boolean) => Promise<void>;
}

export interface ShellPty extends ShellProcess {
  pid: number;
  resize: (size: TerminalSize) => void;
  write: (data: string) => void;
}

const SHELLS = new Set(["zsh", "bash"]);
const NOT_STARTED = 127;
const SIGNALLED = 128;
const LAST_WORDS_MS = 300;
const STOP_MS = 3000;
const STOP_POLL_MS = 50;
const PAGERS = ["AWS_PAGER", "GH_PAGER", "GIT_PAGER", "MANPAGER", "PAGER"];

// A pager would hold a plain `git log` open until q is pressed, and clearing the screen drops what the shell's rc printed.
const ON_TERMINAL = `export ${PAGERS.map((name) => `${name}=cat`).join(" ")}; printf '\\033c'`;
const WITH_ERRORS = "exec 2>&1";

// A login shell alone misses the rc's aliases and direnv's PATH, which the terminal's own prompt has.
const argvOf = (command: string, first: string): [string, ...string[]] => {
  const own = Env.machine.shell;
  const [file, dialect] = SHELLS.has(basename(own)) ? [own, basename(own)] : ["/bin/zsh", "zsh"];
  const quoted = `'${command.replaceAll("'", `'\\''`)}'`;
  return [file, "-il", "-c", `eval "$(direnv export ${dialect} 2>/dev/null)"; ${first}; eval ${quoted}`];
};

const isOver = ({ exitCode, signalCode }: ChildProcess): boolean => typeof exitCode === "number" || !!signalCode;

// What a command left running in the background can hold its output open for as long as that runs.
const endOf = (child: ChildProcess): Promise<number> =>
  new Promise((resolve) => {
    child.once("exit", (code, signal) => {
      const exit = code ?? SIGNALLED + (signal ? constants.signals[signal] : 0);
      const late = setTimeout(() => resolve(exit), LAST_WORDS_MS);
      child.once("close", () => {
        clearTimeout(late);
        resolve(exit);
      });
    });
    child.once("error", () => resolve(NOT_STARTED));
  });

/** Starts an agent's command with no terminal, so one that asks for an answer fails at once instead of waiting for nobody. */
const start = ({ command, env, folder, onOutput }: ShellStarting): ShellProcess => {
  const [file, ...args] = argvOf(command, WITH_ERRORS);
  const child = spawn(file, args, {
    cwd: folder,
    detached: true,
    env: { ...Env.forShell(), ...env },
    stdio: ["ignore", "pipe", "ignore"],
  });
  child.stdout.setEncoding("utf8").on("data", onOutput);
  child.once("error", ({ message }) => onOutput(message));

  const signal = (name: NodeJS.Signals): void => {
    if (child.pid && !isOver(child)) process.kill(-child.pid, name);
  };

  const stop = async (isForced = false): Promise<void> => {
    if (!isForced) {
      signal("SIGINT");
      await Pace.until(() => isOver(child), { every: STOP_POLL_MS, within: STOP_MS });
    }
    signal("SIGKILL");
  };

  return { ended: endOf(child), stop, ...filled({ pid: child.pid }) };
};

/** Starts the user's command in a terminal of its own, so what asks for an answer gets it from them. */
const open = ({ command, env, folder, onOutput, size }: ShellOpening): ShellPty => {
  const [file, ...args] = argvOf(command, ON_TERMINAL);
  const pty = Pty.spawn({ file, args, cwd: folder, ...size, ...filled({ env }) });
  let isEnded = false;
  pty.onData(onOutput);
  const ended = new Promise<number>((resolve) => {
    pty.onExit(({ exitCode, signal }) => {
      isEnded = true;
      resolve(signal ? SIGNALLED + signal : exitCode);
    });
  });
  return {
    ended,
    pid: pty.pid,
    resize: ({ cols, rows }) => {
      if (!isEnded) pty.resize(cols, rows);
    },
    stop: async (isForced = false) => {
      if (isEnded) return;
      if (isForced) pty.kill("SIGKILL");
      else await Pty.interrupt(pty);
    },
    write: (data) => {
      if (!isEnded) pty.write(data);
    },
  };
};

export const ShellProcess = { open, start };
