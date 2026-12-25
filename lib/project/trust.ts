import { readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { readTextSafe, writeAtomic } from "../file.ts";
import { Json } from "../json.ts";
import { Lock } from "../server/lock.ts";
import { Env } from "../env.ts";

const PATIENCE_S = 10;

// Claude Code keeps its global config beside CLAUDE_CONFIG_DIR when set.
const file = (): string => join(Env.claude.configDir ?? homedir(), ".claude.json");

const isAccepted = (projects: Record<string, unknown> | undefined, dir: string): boolean =>
  Json.record(projects?.[dir])?.hasTrustDialogAccepted === true;

/** Claude Code trusts a folder when the user accepted it or one above it. */
const isGiven = (dir: string): boolean => {
  const projects = Json.record(Json.record(Json.of(readTextSafe(file())))?.projects);
  for (let at = dir; ; at = dirname(at)) {
    if (isAccepted(projects, at)) return true;
    if (dirname(at) === at) return false;
  }
};

const write = (dir: string): void => {
  const path = realpathSync(file());
  const config = Json.record(Json.of(readFileSync(path, "utf8")));
  if (!config) throw new Error(`${path} is not the settings Claude Code writes`);
  const projects = Json.record(config.projects) ?? {};
  const held = Json.record(projects[dir]) ?? {};
  const given = { ...config, projects: { ...projects, [dir]: { ...held, hasTrustDialogAccepted: true } } };
  writeAtomic({ path, text: JSON.stringify(given, undefined, 2), mode: 0o600 });
};

/** Only for a folder Sidecar made for itself: a folder of the user's is theirs to accept. The lock is the one Claude Code takes to write the same file. */
const give = async (dir: string): Promise<void> => {
  if (isGiven(dir)) return;
  const waited = (seconds: number): void => console.info(`[trust] waited ${seconds} s for ${file()}`);
  await Lock.around({ file: file(), patienceSeconds: PATIENCE_S, run: async () => write(dir), waited });
};

export const FolderTrust = { give, isGiven };
