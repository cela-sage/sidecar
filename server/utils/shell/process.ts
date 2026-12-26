import { spawn, type ChildProcess } from "node:child_process";
import { constants } from "node:os";
import { basename } from "node:path";
import { Env } from "../../../lib/env.ts";
import { Pace } from "../../../lib/pace.ts";

export interface ShellStarting {
  command: string;
  folder: string;
  onOutput: (data: string) => void;
}

export interface ShellProcess {
  /** The exit code, once it is over. */
  ended: Promise<number>;
  /** Ends it with all it started, at once where `isForced`, and otherwise as ctrl-c does first. */
  stop: (isForced?: boolean) => Promise<void>;
}

const SHELLS = new Set(["zsh", "bash"]);
const NOT_STARTED = 127;
const SIGNALLED = 128;
const LAST_WORDS_MS = 300;
const STOP_MS = 3000;
const STOP_POLL_MS = 50;

// A login shell alone misses the rc's aliases and direnv's PATH, which the terminal's own prompt has, so ac would not be found.
// What the shell itself complains about before the command, such as having no terminal, goes nowhere.
const argvOf = (command: string): [string, ...string[]] => {
  const own = Env.machine.shell;
  const [file, dialect] = SHELLS.has(basename(own)) ? [own, basename(own)] : ["/bin/zsh", "zsh"];
  const quoted = `'${command.replaceAll("'", `'\\''`)}'`;
  return [file, "-il", "-c", `eval "$(direnv export ${dialect} 2>/dev/null)"; exec 2>&1; eval ${quoted}`];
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

/** Starts a command in the user's shell with no terminal, so one that asks for an answer fails at once instead of waiting for it. */
const start = ({ command, folder, onOutput }: ShellStarting): ShellProcess => {
  const [file, ...args] = argvOf(command);
  const child = spawn(file, args, {
    cwd: folder,
    detached: true,
    env: Env.forShell(),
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

  return { ended: endOf(child), stop };
};

export const ShellProcess = { start };
