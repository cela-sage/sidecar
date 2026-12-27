import { existsSync, lstatSync, readFileSync, statSync } from "node:fs";
import { readdir, rm } from "node:fs/promises";
import { join, sep } from "node:path";
import { mapAsync } from "es-toolkit";
import { Disk } from "../../../lib/disk.ts";
import { Git } from "../../../lib/git.ts";
import { plural } from "../../../shared/utils/text.ts";
import { Moves } from "../conversation/list/move.ts";
import { jobsHome } from "../conversation/list/paths.ts";
import { WorktreeBook } from "../worktree/book.ts";

export interface UnsavedWork {
  path: string;
  what: string;
}

interface Linked {
  base: string;
  path: string;
}

const LONG_MS = 10 * 60_000;
const AT_ONCE = 4;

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

const unsavedIn = async (dir: string): Promise<UnsavedWork[]> => {
  const look = async (path: string): Promise<UnsavedWork> => ({
    path,
    what: await workIn(path).catch(() => "a repository git can't read"),
  });
  const looked = await mapAsync(await Disk.checkoutsIn(dir), look, { concurrency: AT_ONCE });
  return looked.filter(({ what }) => what);
};

const unsaved = async (key: string): Promise<UnsavedWork[]> =>
  (await Promise.all(scratchOf(key).map(unsavedIn))).flat();

const isIn = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}${sep}`);

// git takes a clean worktree off its repository's list as it goes, and refuses one that is not clean.
const unlinkClean = async (entry: string): Promise<boolean> => {
  for (const checkout of (await Disk.checkoutsIn(entry)).filter(isLinked)) {
    const args = ["-C", checkout, "worktree", "remove", checkout];
    const { isOk, stderr } = await Git.answer({ args, timeoutMs: LONG_MS });
    if (isOk) continue;
    console.error(`[sleeper] git keeps ${checkout}: ${stderr.trim()}`);
    return false;
  }
  return true;
};

// Both paths as git spells them, since it finds a worktree whose folder is gone by nothing else.
const linkedIn = async (dir: string): Promise<Linked[]> => {
  const asked = ["rev-parse", "--path-format=absolute", "--git-common-dir", "--show-toplevel"];
  const checkouts = (await Disk.checkoutsIn(dir)).filter(isLinked);
  const answers = await Promise.all(checkouts.map((checkout) => Git.ask(checkout, ...asked)));
  return answers.flatMap((answer) => {
    const [base, path] = answer?.split("\n") ?? [];
    return base && path ? [{ base, path }] : [];
  });
};

const unlink = async (linked: Linked[]): Promise<void> => {
  for (const { base, path } of linked.filter((one) => existsSync(one.base))) {
    const args = ["-C", base, "worktree", "remove", "--force", "--force", path];
    const { isOk, stderr } = await Git.answer({ args, timeoutMs: LONG_MS });
    if (!isOk) console.error(`[sleeper] git still lists ${path}: ${stderr.trim()}`);
  }
};

const unlinkAll = async (dir: string): Promise<void> => unlink(await linkedIn(dir));

// git drops a worktree whose folder is gone at once, so the scratch folder goes first.
const discard = async (scratch: string): Promise<void> => {
  if (!existsSync(scratch)) return;
  const linked = await linkedIn(scratch);
  await Disk.discard(scratch);
  await unlink(linked);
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
  for (const step of [unlinkClean, deleted])
    for (const entry of going.filter((one) => !failed.includes(one))) if (!(await step(entry))) failed.push(entry);
  return failed;
};

const remove = async (key: string): Promise<string[]> => {
  WorktreeBook.leave(key);
  const failed: string[] = [];
  for (const scratch of scratchOf(key)) failed.push(...(await empty(scratch)));
  return failed;
};

export const SleeperFiles = { bytesOf, discard, remove, scratchOf, unlinkAll, unsaved, unsavedIn };
