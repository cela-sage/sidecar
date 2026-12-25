import z from "zod";
import { Env } from "../../../lib/env.ts";
import { Command } from "../../../lib/command.ts";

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

const Failed = z.object({
  message: z.string().default(""),
  stderr: z.string().default(""),
  stdout: z.string().default(""),
});

// A push that wants a password fails here instead of hanging the server, and the poll never takes the index lock from an agent.
const ask = async ({ args, bin = "git", env = {}, input = "", timeoutMs = 20_000 }: GitCall): Promise<GitAnswer> => {
  try {
    const ran = await Command.run([bin, ...args], {
      env: Env.inherit({ GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0", ...env }),
      input,
      timeoutMs,
    });
    return { isOk: true, ...ran };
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
