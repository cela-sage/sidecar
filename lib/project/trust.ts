import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { omitBy } from "es-toolkit";
import { readTextSafe, writeAtomic } from "../file.ts";
import { Json } from "../json.ts";
import { Lock } from "../server/lock.ts";
import { Env } from "../env.ts";

type Folders = Record<string, unknown>;

const PATIENCE_S = 10;

// Claude Code keeps its global config beside CLAUDE_CONFIG_DIR when set.
const file = (): string => join(Env.claude.configDir ?? homedir(), ".claude.json");

const isAccepted = (projects: Folders | undefined, dir: string): boolean =>
  Json.record(projects?.[dir])?.hasTrustDialogAccepted === true;

/** Claude Code trusts a folder when the user accepted it or one above it. */
const isGiven = (dir: string): boolean => {
  const projects = Json.record(Json.record(Json.of(readTextSafe(file())))?.projects);
  for (let at = dir; ; at = dirname(at)) {
    if (isAccepted(projects, at)) return true;
    if (dirname(at) === at) return false;
  }
};

const write = (change: (folders: Folders) => Folders): void => {
  const path = realpathSync(file());
  const config = Json.record(Json.of(readFileSync(path, "utf8")));
  if (!config) throw new Error(`${path} is not the settings Claude Code writes`);
  const projects = change(Json.record(config.projects) ?? {});
  writeAtomic({ path, text: JSON.stringify({ ...config, projects }, undefined, 2), mode: 0o600 });
};

const rewrite = async (change: (folders: Folders) => Folders): Promise<void> => {
  const waited = (seconds: number): void => console.info(`[trust] waited ${seconds} s for ${file()}`);
  await Lock.around({ file: file(), patienceSeconds: PATIENCE_S, run: async () => write(change), waited });
};

/** The lock is the one Claude Code takes to write the same file, and a folder of the user's is theirs to accept. */
const give = async (dir: string): Promise<void> => {
  if (isGiven(dir)) return;
  await rewrite((folders) => ({ ...folders, [dir]: { ...Json.record(folders[dir]), hasTrustDialogAccepted: true } }));
};

const forget = async (isGone: (dir: string) => boolean): Promise<void> => {
  if (existsSync(file())) await rewrite((folders) => omitBy(folders, (_held, dir) => isGone(dir)));
};

export const FolderTrust = { forget, give, isGiven };
