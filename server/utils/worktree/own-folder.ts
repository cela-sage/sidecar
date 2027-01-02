import { existsSync, statSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { isInside, nearestDir } from "../../../lib/file.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Git } from "../../../lib/git.ts";
import { Projects } from "../../../lib/project/store.ts";
import { realOf } from "../../../lib/sidecar/paths.ts";
import { ignoredOf } from "../file/tree.ts";
import { Seating } from "../team/seating.ts";
import { WorktreeBook } from "./book.ts";

export interface OwnFolderAsk {
  key: string;
  path: string;
}

const RULE_FILES = new Set(["CLAUDE.md", "CLAUDE.local.md"]);

const checkoutOf = (dir: string): string | undefined => {
  if (existsSync(join(dir, ".git"))) return dir;
  return dirname(dir) === dir ? undefined : checkoutOf(dirname(dir));
};

const isMain = (root: string): boolean => !!statSync(join(root, ".git"), { throwIfNoEntry: false })?.isDirectory();

/** A project folder that is only a part of a repo, such as one of a repo of notes, is not where branches are worked on. */
const isOfProject = (root: string): boolean =>
  Projects.list().some(({ folders }) => folders.some((folder) => isInside(realOf(folder), root)));

const isRule = (inside: string): boolean => RULE_FILES.has(basename(inside)) || inside.startsWith(`.claude${sep}`);

const wordsFor = ({ inside, key, root }: { inside: string; key: string; root: string }): string => {
  const [own] = WorktreeBook.heldBy(key, "").filter((path) => WorktreeBook.baseOf(path) === root);
  const way = own
    ? `Make this change in your worktree, at ${join(own, inside)}.`
    : `Run \`git -C ${root} worktree add -b <name> .claude/worktrees/<name>\` and make this change there, in ${inside}.`;
  return `${root} is ${SidecarConfig.user()}'s own folder, where only they change code, so nothing was written. ${way}`;
};

/** Why an agent's edit may not go ahead: the file is in the user's own checkout of a project, and git keeps it. */
const refusalOf = async ({ key, path }: OwnFolderAsk): Promise<string | undefined> => {
  const near = nearestDir(dirname(path));
  const root = checkoutOf(realOf(near));
  const seat = Seating.of(key);
  if (!root || !seat || seat.probe || !isMain(root) || !isOfProject(root)) return undefined;
  const inside = relative(root, join(realOf(near), relative(near, path)));
  if (isRule(inside) || !(await Git.shaOf(root)) || (await ignoredOf(root, [inside])).has(inside)) return undefined;
  return wordsFor({ inside, key, root });
};

export const OwnFolder = { refusalOf };
