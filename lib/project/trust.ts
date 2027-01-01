import { existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { filterAsync, omitBy } from "es-toolkit";
import { readTextSafe, writeAtomic } from "../file.ts";
import { Git } from "../git.ts";
import { Json } from "../json.ts";
import { Pace } from "../pace.ts";
import { Lock } from "../server/lock.ts";
import { realOf } from "../sidecar/paths.ts";
import { Env } from "../env.ts";

type Folders = Record<string, unknown>;

const PATIENCE_S = 10;

const giving = Pace.shared();

// Claude Code keeps its global config beside CLAUDE_CONFIG_DIR when set.
const file = (): string => join(Env.claude.configDir ?? homedir(), ".claude.json");

const config = (): Folders | undefined => Json.record(Json.of(readTextSafe(file())));

const projects = (): Folders | undefined => Json.record(config()?.projects);

const isAccepted = (held: Folders | undefined, dir: string): boolean =>
  Json.record(held?.[dir])?.hasTrustDialogAccepted === true;

const repoAt = async (dir: string): Promise<{ root?: string; main?: string }> => {
  const read = await Git.ask(dir, "rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir");
  const [root, common] = read?.split("\n") ?? [];
  if (!root || !common) return {};
  return { root, main: basename(common) === ".git" ? dirname(common) : common };
};

/** Claude Code takes trust from above a folder only up to its repository's root, and a worktree's from its main checkout. */
const isGiven = async (dir: string): Promise<boolean> => {
  const { main, root } = await repoAt(dir);
  const held = projects();
  if (main && isAccepted(held, main)) return true;
  for (let at = dir; ; at = dirname(at)) {
    if (isAccepted(held, at)) return true;
    if (at === root || dirname(at) === at) return false;
  }
};

/** The user's yes to Claude Code loading what a CLAUDE.md imports from outside the folder a conversation opens in. */
const takesImports = async (dir: string): Promise<boolean> => {
  const held = projects();
  const { main, root } = await repoAt(dir);
  return [dir, root, main].some((at) => at && Json.record(held?.[at])?.hasClaudeMdExternalIncludesApproved === true);
};

const shutOf = (folders: string[]): Promise<string[]> =>
  filterAsync(folders, async (one) => existsSync(one) && !(await isGiven(realOf(one))));

const write = (change: (folders: Folders) => Folders): void => {
  const path = realpathSync(file());
  const held = config();
  if (!held) throw new Error(`${path} is not the settings Claude Code writes`);
  const changed = { ...held, projects: change(Json.record(held.projects) ?? {}) };
  writeAtomic({ path, text: JSON.stringify(changed, undefined, 2), mode: 0o600 });
};

const rewrite = async (change: (folders: Folders) => Folders): Promise<void> => {
  const waited = (seconds: number): void => console.info(`[trust] waited ${seconds} s for ${file()}`);
  await Lock.around({ file: file(), patienceSeconds: PATIENCE_S, run: async () => write(change), waited });
};

/** The lock is the one Claude Code takes to write the same file, and a folder of the user's is given only on their own press. */
const give = (dir: string): Promise<void> =>
  giving(dir, async () => {
    if (await isGiven(dir)) return;
    await rewrite((folders) => ({ ...folders, [dir]: { ...Json.record(folders[dir]), hasTrustDialogAccepted: true } }));
  });

const forget = async (isGone: (dir: string) => boolean): Promise<void> => {
  if (existsSync(file())) await rewrite((folders) => omitBy(folders, (_held, dir) => isGone(dir)));
};

/** Settings that do not read for a moment say nothing about what the user trusts. */
const isReadable = (): boolean => !!config();

export const FolderTrust = { file, forget, give, isGiven, isReadable, shutOf, takesImports };
