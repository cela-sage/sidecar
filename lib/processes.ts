import { platform } from "node:os";
import { Command } from "./command.ts";
import { isObject } from "./text.ts";

export interface RunningProcess {
  pid: number;
  parent: number;
  user: number;
  command: string;
}

/** The process a terminal gives its keys to. */
export interface FrontProcess {
  command: string;
  pid: number;
  tty: string;
}

// Apple's tools on the sealed system volume, so no PATH an agent controls picks what answers.
const PS = "/bin/ps";
const LSOF = "/usr/sbin/lsof";
const STTY = ["/bin/stty", platform() === "darwin" ? "-f" : "-F"];
const ASKS_MS = 10_000;

const ps = (...args: string[]): Promise<string> => Command.ask([PS, ...args], { timeoutMs: ASKS_MS });

const list = async (): Promise<RunningProcess[]> => {
  const table = await ps("-A", "-o", "pid=,ppid=,uid=,command=");
  return [...table.matchAll(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/gm)].map(([, pid, parent, user, command = ""]) => ({
    command,
    parent: Number(parent),
    pid: Number(pid),
    user: Number(user),
  }));
};

const commandOf = (pid: number): Promise<string> => ps("-o", "command=", "-p", String(pid));

const parentOf = async (pid: number): Promise<number> => Number(await ps("-o", "ppid=", "-p", String(pid)));

const environmentOf = (pid: number): Promise<string> => ps("-wwE", "-o", "command=", "-p", String(pid));

const frontOf = async (pid: number): Promise<FrontProcess | undefined> => {
  const [, front, tty] = /^\s*(\d+)\s+(\S+)/.exec(await ps("-o", "tpgid=,tty=", "-p", String(pid))) ?? [];
  if (!front || !tty) return undefined;
  return { command: await commandOf(Number(front)), pid: Number(front), tty: `/dev/${tty}` };
};

// A line editor takes each key as it comes, where a program that only waits for a line leaves that to the terminal.
const takesKeys = async (tty: string): Promise<boolean> =>
  /(^|\s)-icanon\b/.test(await Command.ask([...STTY, tty, "-a"], { timeoutMs: ASKS_MS }));

const folderOf = async (pid: number): Promise<string | undefined> => {
  const told = await Command.ask([LSOF, "-a", "-d", "cwd", "-p", String(pid), "-Fn"], { timeoutMs: ASKS_MS });
  return /^n(\/.*)$/m.exec(told)?.[1];
};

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

// A command can ignore INT, TERM and HUP, and pkill -t matches nothing on macOS, so each process gets its own SIGKILL.
const killTerminalOf = async (pid: number): Promise<void> => {
  const { stdout: tty } = await Command.run([PS, "-o", "tty=", "-p", String(pid)]);
  const { stdout: pids } = await Command.run([PS, "-t", tty.trim(), "-o", "pid="]);
  await Command.run(["kill", "-KILL", ...pids.trim().split(/\s+/)]);
};

export const Processes = {
  commandOf,
  environmentOf,
  folderOf,
  frontOf,
  holdersOf,
  isAlive,
  killTerminalOf,
  list,
  parentOf,
  takesKeys,
};
