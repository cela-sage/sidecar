import { existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { compact, uniq } from "es-toolkit";
import { Command, type CommandOptions, type CommandOutput } from "./command.ts";
import { SidecarConfig } from "./config.ts";
import { Env } from "./env.ts";

export interface HostOptions extends CommandOptions {
  at?: string;
}

// The installer keeps this symlink current, and a process launchd started may not have a login shell's PATH.
const own = (): string => join(homedir(), ".local", "bin", "claude");

const binary = (): string => {
  if (Env.claude.binary) return Env.claude.binary;
  const { claudeBinary } = SidecarConfig.read();
  if (claudeBinary && existsSync(claudeBinary)) return claudeBinary;
  return existsSync(own()) ? own() : "claude";
};

const pathsOf = (set: string): string[] =>
  isAbsolute(set) ? [set] : compact(Env.machine.path.split(delimiter)).map((dir) => join(dir, set));

const link = (): string | undefined => pathsOf(binary()).find((path) => existsSync(path));

const installed = (): string | undefined => {
  const found = link();
  return found && realpathSync(found);
};

const places = (): string[] => {
  const named = Env.claude.binary ? [Env.claude.binary] : [SidecarConfig.read().claudeBinary, own(), "claude"];
  return uniq(compact([...compact(named).flatMap(pathsOf), installed()]));
};

// Inherited CLAUDE* variables would make a session started from here a child of this one, except the config dir, the server's own root.
const env = (): Record<string, string> =>
  Env.inherit({}, (name) => name === "CLAUDE_CONFIG_DIR" || !name.startsWith("CLAUDE"));

const run = (args: string[], { at = binary(), ...options }: HostOptions = {}): Promise<CommandOutput> =>
  Command.run([at, ...args], { env: env(), ...options });

const session = (): string => Env.claude.session;

const printedKey = (stdout: string): string | undefined =>
  stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/)?.[0];

export const Host = {
  binary,
  env,
  installed,
  key: (): string => session().slice(0, 8),
  link,
  places,
  printedKey,
  run,
  session,
};
