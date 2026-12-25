import { execFile } from "node:child_process";
import { promisify } from "node:util";

export interface CommandOptions {
  cwd?: string;
  env?: Record<string, string>;
  /** What it reads from its standard input, which stays open when this is left out. */
  input?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface CommandOutput {
  stderr: string;
  stdout: string;
}

const execute = promisify(execFile);
const MOST_BYTES = 256 * 1024 * 1024;

/** Runs a program to its end and gives what it printed, and throws when it fails, which says enough of one that ended before it read its input. */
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
  if (typeof input === "string") {
    running.child.stdin?.on("error", () => undefined);
    running.child.stdin?.end(input);
  }
  return running;
};

/** What it printed, or nothing when it failed, for a question whose failure is an answer too. */
const ask = async (argv: readonly string[], options?: CommandOptions): Promise<string> =>
  (await run(argv, options).catch(() => undefined))?.stdout.trim() ?? "";

export const Command = { ask, run };
