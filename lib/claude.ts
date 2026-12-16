import { existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";

// The installer keeps this symlink current, and a process launchd started may not have a login shell's PATH.
const binary = (): string => {
  const set = process.env.CLAUDE_BIN;
  if (set) return set;
  const link = join(homedir(), ".local", "bin", "claude");
  return existsSync(link) ? link : "claude";
};

const installed = (): string | undefined => {
  const set = binary();
  const found = isAbsolute(set)
    ? set
    : (process.env.PATH ?? "")
        .split(delimiter)
        .map((dir) => join(dir, set))
        .find((path) => existsSync(path));
  return found && existsSync(found) ? realpathSync(found) : undefined;
};

// Inherited CLAUDE* variables would make a session started from here a child of this one, except the config dir, the server's own root.
const env = (): NodeJS.ProcessEnv =>
  Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key === "CLAUDE_CONFIG_DIR" || !key.startsWith("CLAUDE")),
  );

const session = (): string => process.env.CLAUDE_CODE_SESSION_ID ?? "";

const printedKey = (stdout: string): string | undefined =>
  stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/)?.[0];

export const Claude = { binary, env, installed, key: (): string => session().slice(0, 8), printedKey, session };

export const Host = Claude;
