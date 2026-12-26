import { lstatSync, readFileSync, statSync } from "node:fs";
import { readdir, rm } from "node:fs/promises";
import { join, sep } from "node:path";
import { Disk } from "../../../lib/disk.ts";
import { Git } from "../../../lib/git.ts";
import { plural } from "../../../shared/utils/text.ts";
import { Moves } from "../conversation/list/move.ts";
import { jobsHome } from "../conversation/list/paths.ts";
import { WorktreeBook } from "../worktree/book.ts";

export interface UnsavedWork {
  path: string;
  /** Such as "3 changed files and 1 commit on no remote". */
  what: string;
}

const LONG_MS = 10 * 60_000;

/** The scratch folder of each job the agent has had, since a respawn leaves the old one behind. */
const scratchOf = (key: string): string[] =>
  Moves.before(Moves.latest(key))
    .map((one) => join(jobsHome(), one, "tmp"))
    .filter((path) => lstatSync(path, { throwIfNoEntry: false })?.isDirectory());

const bytesOf = (key: string): Promise<number> => Disk.bytesOf([...scratchOf(key), ...WorktreeBook.heldBy(key, "")]);

// A submodule has a file there too, which names its repository's modules instead.
const isLinked = (checkout: string): boolean => {
  const link = join(checkout, ".git");
  return statSync(link).isFile() && readFileSync(link, "utf8").includes("/worktrees/");
};

// A test's stand-in for a remote goes with the scratch folder it is in, so what was pushed there is saved nowhere.
const hasRemoteBeside = async (checkout: string): Promise<boolean> =>
  !!(await Git.ask(checkout, "config", "--get-regexp", String.raw`^remote\..*\.url$`))?.includes(jobsHome());

// The commits of a linked worktree live in its repository, so only those no branch there holds go with the folder.
const commitsOnlyIn = async (checkout: string): Promise<number> => {
  if (!(await Git.holds(checkout, "rev-parse", "--verify", "-q", "HEAD"))) return 0;
  if (isLinked(checkout)) return Git.count(checkout, "HEAD", "--not", "--branches", "--remotes");
  const saved = (await hasRemoteBeside(checkout))
    ? ["--exclude=refs/remotes/*", "--all"]
    : ["--all", "--not", "--remotes"];
  return Git.count(checkout, "HEAD", ...saved);
};

const workIn = async (checkout: string): Promise<string> => {
  const [status, commits] = await Promise.all([Git.read(checkout, "status", "--porcelain"), commitsOnlyIn(checkout)]);
  const changed = status.split("\n").filter(Boolean).length;
  return [
    ...(changed ? [plural(changed, "changed file")] : []),
    ...(commits ? [`${plural(commits, "commit")} on no remote`] : []),
  ].join(" and ");
};

/** The work in a folder's checkouts that is saved nowhere else. */
const unsavedIn = async (dir: string): Promise<UnsavedWork[]> => {
  const found: UnsavedWork[] = [];
  for (const path of await Disk.checkoutsIn(dir)) {
    const what = await workIn(path).catch(() => "a repository git can't read");
    if (what) found.push({ path, what });
  }
  return found;
};

/** The work in an agent's scratch folders that is saved nowhere else. */
const unsaved = async (key: string): Promise<UnsavedWork[]> =>
  (await Promise.all(scratchOf(key).map(unsavedIn))).flat();

const isIn = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}${sep}`);

// git takes a clean worktree off its repository's list as it goes, and refuses one that is not clean.
const unlink = async (entry: string): Promise<boolean> => {
  for (const checkout of (await Disk.checkoutsIn(entry)).filter(isLinked)) {
    const args = ["-C", checkout, "worktree", "remove", checkout];
    const { isOk, stderr } = await Git.answer({ args, timeoutMs: LONG_MS });
    if (isOk) continue;
    console.error(`[sleeper] git keeps ${checkout}: ${stderr.trim()}`);
    return false;
  }
  return true;
};

const deleted = async (entry: string): Promise<boolean> => {
  const failure: unknown = await rm(entry, { recursive: true, force: true }).catch((error: unknown) => error);
  if (failure) console.error(`[sleeper] ${entry} stays`, failure);
  return !failure;
};

// Worktrees go before anything else, because the repository of one can be in the same scratch folder.
const empty = async (scratch: string): Promise<string[]> => {
  const kept = (await unsavedIn(scratch)).map(({ path }) => path);
  const going = (await readdir(scratch))
    .map((name) => join(scratch, name))
    .filter((entry) => !kept.some((path) => isIn(path, entry) || isIn(entry, path)));
  const failed: string[] = [];
  for (const step of [unlink, deleted])
    for (const entry of going.filter((one) => !failed.includes(one))) if (!(await step(entry))) failed.push(entry);
  return failed;
};

/** Deletes what a sleeping agent left in its scratch folders, but for unsaved work, and hands its worktrees to the sweep that removes them. Says what could not be deleted. */
const remove = async (key: string): Promise<string[]> => {
  WorktreeBook.leave(key);
  const failed: string[] = [];
  for (const scratch of scratchOf(key)) failed.push(...(await empty(scratch)));
  return failed;
};

export const SleeperFiles = { bytesOf, remove, scratchOf, unsaved, unsavedIn };
