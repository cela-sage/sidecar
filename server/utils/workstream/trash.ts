import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { StoredComments } from "../comment/store.ts";
import { TaskHistory } from "./history.ts";

const SLUG = /^[a-z0-9][a-z0-9-]*$/;

const home = (): string => join(Sidecar.home(), "trash");

const move = (from: string, to: string): void => {
  if (!existsSync(from)) return;
  mkdirSync(dirname(to), { recursive: true });
  StoredComments.move(from, to);
};

const holds = (file: TaskFile): boolean => dirname(file.path) === Sidecar.artifacts();

const trash = (file: TaskFile): boolean => {
  if (!holds(file)) return false;
  TaskHistory.trash(file.slug);
  move(file.path, join(home(), `${file.slug}.md`));
  return true;
};

const restore = (slug: string): boolean => {
  const kept = join(home(), `${slug}.md`);
  const back = join(Sidecar.artifacts(), `${slug}.md`);
  if (!SLUG.test(slug) || !existsSync(kept) || existsSync(back)) return false;
  move(kept, back);
  TaskHistory.restore(slug);
  return true;
};

// A removed project's rules leave with it, so a project onboarded later under its key starts from its own.
const trashRules = (project: string, rules: string): void =>
  move(rules, join(home(), "projects", `${project}-${Date.now()}`));

export const TaskTrash = { holds, restore, trash, trashRules };
