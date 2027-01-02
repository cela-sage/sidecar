import { existsSync } from "node:fs";
import { join } from "node:path";
import { Git } from "../../../../lib/git.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { CodeRef } from "../../../../shared/types/code.ts";
import { WorktreeBook } from "../../worktree/book.ts";
import { CodeBranches } from "../branches.ts";
import { CodeBranchPlace } from "./at.ts";

export interface CodeOpenAsked extends CodeRef {
  folder: string;
  key: string;
  onChange: () => void;
}

const OPENS_MS = 2 * 60_000;

const freeIn = (base: string, branch: string): string => {
  const wanted = join(WorktreeBook.homeIn(base), branch.replaceAll("/", "-"));
  for (let at = 1; ; at += 1) {
    const path = at === 1 ? wanted : `${wanted}-${at}`;
    if (!existsSync(path)) return path;
  }
};

const made = async ({
  base,
  branch,
  name,
  root,
}: Record<"base" | "branch" | "name" | "root", string>): Promise<string> => {
  const path = freeIn(base, branch);
  const isHere = await Git.hasBranch(root, branch);
  const what = isHere ? [path, branch] : ["--track", "-b", branch, path, name];
  const { isOk, stderr } = await Git.answer({
    args: ["-C", base, "worktree", "add", ...what],
    timeoutMs: OPENS_MS,
  });
  if (!isOk) throw new Refusal(`Git didn't open it. ${stderr.trim()}`);
  return path;
};

/** A branch opens in a folder of its own, in an agent's name, so the one the user is in stays as it is. */
const run = async ({ folder, key, kind, name, onChange }: CodeOpenAsked): Promise<string> => {
  const { base, root, trees } = await CodeBranchPlace.placesOf(folder);
  const branch = kind === "remote" ? name.slice(name.indexOf("/") + 1) : name;
  const there = trees.find((one) => one.branch === branch)?.path;
  if (there && (there === base || there === root || WorktreeBook.isHeld(there))) return branch;
  const owner = await CodeBranches.ownerOf({ folder, key }, { kind, name });
  if (!owner) throw new Refusal("This project has no agent yet who could answer for it");
  WorktreeBook.take({ base, branch, key: owner, root: there ?? (await made({ base, branch, name, root })) });
  onChange();
  return branch;
};

export const CodeOpening = { run };
