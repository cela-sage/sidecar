import { existsSync } from "node:fs";
import { rm, rmdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { uniq } from "es-toolkit";
import { homePath, isInside, listDir, readTextSafe } from "../../../lib/file.ts";
import { Git } from "../../../lib/git.ts";
import { FolderTrust } from "../../../lib/project/trust.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { realOf, Sidecar } from "../../../lib/sidecar/paths.ts";
import type { UninstallEnd } from "../../../shared/types/uninstall.ts";
import { does, plural } from "../../../shared/utils/text.ts";
import { ClaudeDaemon } from "../claude/daemon.ts";
import { Moves } from "../conversation/list/move.ts";
import { chatsOf, folderSlug, jobsHome, projectsHome } from "../conversation/list/paths.ts";
import { SleeperFiles } from "../sleeper/files.ts";
import { Seating } from "../team/seating.ts";
import { WorktreeBook } from "../worktree/book.ts";
import { removeWorktree, type WorktreeAt } from "../worktree/removal.ts";
import { UninstallAgents } from "./agents.ts";

// Named one by one, because Claude Code spells a folder beside Sidecar's own, such as its backups, like one inside it.
const roomsOf = (keys: string[]): string[] => [
  ...["probes", "projects", "ticket-chat"].map((name) => join(Sidecar.home(), name)),
  ...keys.map((key) => join(jobsHome(), key)),
];

const chatsIn = (rooms: string[]): string[] => {
  const slugs = rooms.map((room) => folderSlug(realOf(room)));
  return listDir(projectsHome())
    .filter((name) => slugs.some((slug) => name === slug || name.startsWith(`${slug}-`)))
    .map((name) => join(projectsHome(), name));
};

// The folder of a project the user talks in too still holds something, and rmdir takes only an empty one.
const removeChats = async (keys: string[], rooms: string[]): Promise<void> => {
  const chats = chatsOf(new Set(keys));
  for (const path of [...chats, ...chatsIn(rooms)]) await rm(path, { force: true, recursive: true });
  for (const folder of uniq(chats.map((path) => dirname(path)))) await rmdir(folder).catch(() => undefined);
};

// Claude Code locks the worktree of a conversation, and the lock outlives one that is ended from here.
const unlock = async ({ base, path }: WorktreeAt): Promise<void> => {
  const lock = await Git.ask(path, "rev-parse", "--path-format=absolute", "--git-path", "locked");
  if (readTextSafe(lock)?.startsWith("claude ")) await Git.ask(base, "worktree", "unlock", path);
};

const removeWorktrees = async (): Promise<string[]> => {
  const trees = WorktreeBook.all().filter(({ path }) => WorktreeBook.isOurs(path) && existsSync(path));
  for (const { base, path } of trees) {
    await unlock({ base, path });
    await removeWorktree({ base, path }).catch((error: unknown) => console.error(`[uninstall] ${path} stays`, error));
  }
  return trees.map(({ path }) => path).filter((path) => existsSync(path));
};

const run = async (): Promise<UninstallEnd> => {
  const left = UninstallAgents.all().length;
  if (left)
    throw new Refusal(`${plural(left, "agent")} ${does(left, "is")} still there, so run \`sidecar uninstall\` again`);
  const keys = [...Seating.all().keys()].flatMap((key) => Moves.before(key));
  const rooms = roomsOf(keys);
  await removeChats(keys, rooms);
  await SleeperFiles.unlinkAll(Sidecar.home());
  const spelled = uniq([...rooms, ...rooms.map(realOf)]);
  await FolderTrust.forget((dir) => spelled.some((room) => isInside(room, dir)));
  const worktrees = await removeWorktrees();
  await ClaudeDaemon.release();
  return { worktrees: worktrees.map(homePath) };
};

export const UninstallLast = { run };
