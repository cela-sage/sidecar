import { Command } from "./command.ts";
import { isObject } from "./text.ts";

export interface RunningProcess {
  pid: number;
  parent: number;
  /** The line that started it, program and arguments. */
  command: string;
}

// Apple's tools on the sealed system volume, so no PATH an agent controls picks what answers.
const PS = "/bin/ps";
const LSOF = "/usr/sbin/lsof";
const ASKS_MS = 10_000;

const ps = (...args: string[]): Promise<string> => Command.ask([PS, ...args], { timeoutMs: ASKS_MS });

const list = async (): Promise<RunningProcess[]> => {
  const table = await ps("-A", "-o", "pid=,ppid=,command=");
  return [...table.matchAll(/^\s*(\d+)\s+(\d+)\s+(.*)$/gm)].map(([, pid, parent, command = ""]) => ({
    command,
    parent: Number(parent),
    pid: Number(pid),
  }));
};

const commandOf = (pid: number): Promise<string> => ps("-o", "command=", "-p", String(pid));

const parentOf = async (pid: number): Promise<number> => Number(await ps("-o", "ppid=", "-p", String(pid)));

/** Its command with the variables it was started with behind it, which macOS shows for the user's own. */
const environmentOf = (pid: number): Promise<string> => ps("-wwE", "-o", "command=", "-p", String(pid));

/** The processes that have the file open, such as a script and the output it writes. */
const holdersOf = async (path: string): Promise<number[]> => {
  const pids = await Command.ask([LSOF, "-t", "--", path], { timeoutMs: ASKS_MS });
  return pids.split("\n").filter(Boolean).map(Number);
};

// Signal 0 tests for the process without touching it, and EPERM means it lives and belongs to someone else.
const isAlive = (pid: number): boolean => {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return isObject(error) && error.code === "EPERM";
  }
};

// A command can ignore INT, TERM and HUP, and pkill -t matches nothing on macOS, so each process on the terminal gets its own SIGKILL.
const killTerminalOf = async (pid: number): Promise<void> => {
  const { stdout: tty } = await Command.run([PS, "-o", "tty=", "-p", String(pid)]);
  const { stdout: pids } = await Command.run([PS, "-t", tty.trim(), "-o", "pid="]);
  await Command.run(["kill", "-KILL", ...pids.trim().split(/\s+/)]);
};

/** The programs that run on this machine. */
export const Processes = { commandOf, environmentOf, holdersOf, isAlive, killTerminalOf, list, parentOf };
