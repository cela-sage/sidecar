import { type ChildProcess, execFile } from "node:child_process";
import { promisify } from "node:util";
import z from "zod";

export interface GitCall {
  args: string[];
  bin?: "git" | "pnpm" | "rm";
  env?: Record<string, string>;
  input?: string;
  timeoutMs?: number;
}

export interface GitAnswer {
  isOk: boolean;
  stderr: string;
  stdout: string;
}

const run = promisify(execFile);
const Failed = z.object({
  message: z.string().default(""),
  stderr: z.string().default(""),
  stdout: z.string().default(""),
});

// git can answer before it has read its input, and its exit code already says whether that was fine.
const feed = ({ stdin }: ChildProcess, input: string): void => {
  stdin?.on("error", () => undefined);
  stdin?.end(input);
};

// A push that wants a password fails here instead of hanging the server, and the poll never takes the index lock from an agent.
const ask = async ({ args, bin = "git", env = {}, input = "", timeoutMs = 20_000 }: GitCall): Promise<GitAnswer> => {
  try {
    const pending = run(bin, args, {
      encoding: "utf8",
      env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0", ...env },
      maxBuffer: 64 * 1024 * 1024,
      timeout: timeoutMs,
    });
    feed(pending.child, input);
    const { stderr, stdout } = await pending;
    return { isOk: true, stderr, stdout };
  } catch (error) {
    const { message, stderr, stdout } = Failed.parse(error);
    return { isOk: false, stderr: stderr || message, stdout };
  }
};

const read = async (dir: string, ...args: string[]): Promise<string> => {
  const { isOk, stderr, stdout } = await ask({ args: ["-C", dir, ...args] });
  if (!isOk) throw new Error(`git ${args[0]} failed in ${dir}: ${stderr.trim()}`);
  return stdout;
};

const holds = async (dir: string, ...args: string[]): Promise<boolean> =>
  (await ask({ args: ["-C", dir, ...args] })).isOk;

export const Exec = { ask, holds, read };
