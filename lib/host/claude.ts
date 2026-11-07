import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// The installer keeps this symlink current, and a process launchd started may not have a login shell's PATH.
const binary = (): string => {
  const set = process.env.CLAUDE_BIN;
  if (set) return set;
  const installed = join(homedir(), ".local", "bin", "claude");
  return existsSync(installed) ? installed : "claude";
};

// Inherited CLAUDE* variables would make a session started from here a child of this process's own.
const env = (): NodeJS.ProcessEnv =>
  Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE")));

const session = (): string => process.env.CLAUDE_CODE_SESSION_ID ?? "";

export const Claude = { binary, env, key: (): string => session().slice(0, 8), session };
