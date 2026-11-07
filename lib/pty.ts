import { execFile } from "node:child_process";
import { accessSync, chmodSync, constants, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { spawn as spawnPty, type IPty } from "node-pty";

export interface PtySpawn {
  file: string;
  args: string[];
  cwd: string;
  cols: number;
  rows: number;
  term?: string;
  env?: Record<string, string>;
}

interface Ending {
  pty: IPty;
  key: string;
  last: () => Promise<void> | void;
}

const command = promisify(execFile);
const DETACH = "\x1a";
const INTERRUPT = "\x03";
const ENDING_MS = 3000;
const KEPT = new Set(["CLAUDE_BIN", "CLAUDE_CONFIG_DIR"]);
const DROPPED = ["CLAUDE", "DIRENV_"];

// pnpm drops the exec bit on node-pty's prebuilt helper, and posix_spawnp fails without it.
const prepare = (): void => {
  const root = dirname(createRequire(import.meta.url).resolve("node-pty/package.json"));
  const helper = join(root, "prebuilds", `${process.platform}-${process.arch}`, "spawn-helper");
  if (!existsSync(helper)) return;
  try {
    accessSync(helper, constants.X_OK);
  } catch {
    chmodSync(helper, 0o755);
  }
};

// The server's own Claude session and direnv folder are not the new shell's, and would leak into it.
const cleanEnv = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries(process.env).filter(
      (pair): pair is [string, string] =>
        !!pair[1] && (KEPT.has(pair[0]) || !DROPPED.some((prefix) => pair[0].startsWith(prefix))),
    ),
  );

const spawn = ({ file, args, cwd, cols, rows, term = "xterm-256color", env }: PtySpawn): IPty => {
  prepare();
  return spawnPty(file, args, { name: term, cols, rows, cwd, env: { ...cleanEnv(), COLORTERM: "truecolor", ...env } });
};

const ending = ({ pty, key, last }: Ending): Promise<void> =>
  new Promise((done) => {
    const timer = setTimeout(() => void Promise.resolve(last()).finally(done), ENDING_MS);
    pty.onExit(() => {
      clearTimeout(timer);
      done();
    });
    pty.write(key);
  });

// A command can ignore INT, TERM and HUP, and pkill -t matches nothing on macOS, so each process on the terminal gets its own SIGKILL.
const killTerminal = async (pty: IPty): Promise<void> => {
  const { stdout: tty } = await command("ps", ["-o", "tty=", "-p", String(pty.pid)]);
  const { stdout: pids } = await command("ps", ["-t", tty.trim(), "-o", "pid="]);
  await command("kill", ["-KILL", ...pids.trim().split(/\s+/)]);
};

// Ctrl+Z is how `claude attach` lets go of a session and leaves it running.
const detach = (pty: IPty): Promise<void> => ending({ pty, key: DETACH, last: () => pty.kill() });

// Ctrl+C reaches the whole foreground group, so a dev server's children stop with it.
const interrupt = (pty: IPty): Promise<void> =>
  ending({ pty, key: INTERRUPT, last: () => killTerminal(pty).catch(() => pty.kill("SIGKILL")) });

export const Pty = { detach, interrupt, prepare, spawn };
