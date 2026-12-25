import { existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { Command, type CommandOptions, type CommandOutput } from "./command.ts";
import { Env } from "./env.ts";

// The installer keeps this symlink current, and a process launchd started may not have a login shell's PATH.
const binary = (): string => {
  if (Env.claude.binary) return Env.claude.binary;
  const link = join(homedir(), ".local", "bin", "claude");
  return existsSync(link) ? link : "claude";
};

const installed = (): string | undefined => {
  const set = binary();
  const found = isAbsolute(set)
    ? set
    : Env.machine.path
        .split(delimiter)
        .map((dir) => join(dir, set))
        .find((path) => existsSync(path));
  return found && existsSync(found) ? realpathSync(found) : undefined;
};

// Inherited CLAUDE* variables would make a session started from here a child of this one, except the config dir, the server's own root.
const env = (): Record<string, string> =>
  Env.inherit({}, (name) => name === "CLAUDE_CONFIG_DIR" || !name.startsWith("CLAUDE"));

/** Runs Claude Code's own command line to its end. */
const run = (args: string[], options: CommandOptions = {}): Promise<CommandOutput> =>
  Command.run([binary(), ...args], { env: env(), ...options });

const session = (): string => Env.claude.session;

const printedKey = (stdout: string): string | undefined =>
  stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/)?.[0];

export const Host = { binary, env, installed, key: (): string => session().slice(0, 8), printedKey, run, session };
