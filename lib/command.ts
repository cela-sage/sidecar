import { execFile } from "node:child_process";
import { promisify } from "node:util";
import z from "zod";

export interface CommandOptions {
  cwd?: string;
  env?: Record<string, string>;
  input?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface CommandOutput {
  stderr: string;
  stdout: string;
}

export interface CommandAnswer extends CommandOutput {
  isOk: boolean;
}

const execute = promisify(execFile);
const MOST_BYTES = 256 * 1024 * 1024;

const Failed = z.object({
  message: z.string().default(""),
  stderr: z.string().default(""),
  stdout: z.string().default(""),
});

// `claude --bg` waits 3 seconds for words on an input left open, so it is closed also where there is nothing to say.
const run = (
  [program = "", ...args]: readonly string[],
  { input, timeoutMs, ...options }: CommandOptions = {},
): Promise<CommandOutput> => {
  const running = execute(program, args, {
    ...options,
    encoding: "utf8",
    maxBuffer: MOST_BYTES,
    timeout: timeoutMs,
  });
  running.child.stdin?.on("error", () => undefined);
  running.child.stdin?.end(input);
  return running;
};

const answer = async (argv: readonly string[], options?: CommandOptions): Promise<CommandAnswer> => {
  try {
    return { isOk: true, ...(await run(argv, options)) };
  } catch (error) {
    const { message, stderr, stdout } = Failed.parse(error);
    return { isOk: false, stderr: stderr || message, stdout };
  }
};

const ask = async (argv: readonly string[], options?: CommandOptions): Promise<string> =>
  (await run(argv, options).catch(() => undefined))?.stdout.trim() ?? "";

export const Command = { answer, ask, run };
