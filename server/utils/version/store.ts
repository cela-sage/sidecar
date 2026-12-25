import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { orderBy, sumBy } from "es-toolkit";
import z from "zod";
import { Disk } from "../../../lib/disk.ts";
import { mtimeOf, readTextSafe } from "../../../lib/file.ts";
import { Git } from "../../../lib/git.ts";
import { Json } from "../../../lib/json.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { errorText } from "../../../lib/text.ts";
import type { BaselineOrigin, FileVersion } from "../../../shared/types/version.ts";
import { storePath } from "./plan.ts";
import { VersionRow } from "./row.ts";

export interface IndexedFile {
  baseline: BaselineOrigin;
  /** The commit before this file's first version, which holds its baseline when one was recorded. */
  base?: string;
  skipped?: string;
  versions: FileVersion[];
}

export interface StoreIndex {
  key: string;
  id: string;
  size: number;
  turns: number;
  bytes: number;
  capped?: boolean;
  files: Record<string, IndexedFile>;
}

export interface StoreCommit {
  message: string;
  by: string;
  at: number;
}

export interface StoredAt {
  key: string;
  sha: string;
  /** The path as the store holds it. */
  file: string;
}

export interface Pruned {
  kept: string[];
  dropped: string[];
  bytes: number;
}

const LOCK_STALE_MS = 60_000;

const Index = z.object({
  key: z.string(),
  id: z.string(),
  size: z.number(),
  turns: z.number(),
  bytes: z.number(),
  capped: z.boolean().optional(),
  files: z.record(
    z.string(),
    z.object({
      baseline: z.enum(["absent", "exact", "reconstructed", "unknown"]),
      base: z.string().optional(),
      skipped: z.string().optional(),
      versions: z.array(VersionRow),
    }),
  ),
}) satisfies z.ZodType<StoreIndex>;

const home = (): string => join(Sidecar.home(), "versions");
const dirOf = (key: string): string => join(home(), key);
const treeOf = (key: string): string => join(dirOf(key), "tree");
const indexOf = (key: string): string => join(dirOf(key), "index.json");

const read = (key: string): StoreIndex | undefined => {
  if (!existsSync(indexOf(key))) return undefined;
  const { data, error } = Index.safeParse(Json.of(readTextSafe(indexOf(key))));
  if (error) {
    console.error(
      `[versions] the index of ${key} does not parse, so its store is rebuilt: ${error.issues[0]?.message}`,
    );
  }
  return data;
};

const write = (index: StoreIndex): void => {
  mkdirSync(dirOf(index.key), { recursive: true });
  writeFileSync(indexOf(index.key), JSON.stringify(index));
};

const take = (lock: string, key: string): void => {
  for (let attempt = 0; ; attempt++) {
    try {
      return closeSync(openSync(lock, "wx"));
    } catch {
      const age = Date.now() - (mtimeOf(lock) ?? 0);
      if (age > LOCK_STALE_MS) unlinkSync(lock);
      else if (attempt > 200) throw new Error(`version store for ${key} is locked`);
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
};

// A browser polling two panels and a rebuild from the CLI would otherwise share one git index.
const locked = <T>(key: string, run: () => T): T => {
  const lock = join(dirOf(key), "lock");
  mkdirSync(dirOf(key), { recursive: true });
  take(lock, key);
  try {
    return run();
  } finally {
    try {
      rmSync(lock, { force: true });
    } catch (error) {
      console.error(`[versions] could not release the lock of ${key}: ${errorText(error)}`);
    }
  }
};

// 256 is the lowest gc.auto git honours, so a store packs at a few hundred loose objects, not 6700.
const init = (key: string): void => {
  const tree = treeOf(key);
  rmSync(dirOf(key), { recursive: true, force: true });
  mkdirSync(tree, { recursive: true });
  Git.readSync(tree, "init", "-q", "-b", "main", "--template=");
  const settings: [string, string][] = [
    ["user.name", "sidecar"],
    ["user.email", "sidecar@local"],
    ["core.autocrlf", "false"],
    ["gc.auto", "256"],
    ["gc.autoDetach", "false"],
  ];
  for (const [name, value] of settings) Git.readSync(tree, "config", name, value);
};

// Forced: a .gitignore the conversation wrote is mirrored too, and must not hide the store's own files.
const commit = (key: string, { message, by, at }: StoreCommit): void => {
  const stamp = new Date(at).toISOString();
  Git.readSync(treeOf(key), "add", "-A", "-f", ".");
  Git.sync({
    args: ["commit", "-q", "--allow-empty", "-m", message, "--author", `${by || "session"} <sidecar@local>`],
    dir: treeOf(key),
    env: { GIT_AUTHOR_DATE: stamp, GIT_COMMITTER_DATE: stamp },
  });
};

// A path can be a file in one turn and a directory in the next, and either shape blocks the other.
const clearShape = (root: string, target: string): void => {
  if (statSync(target, { throwIfNoEntry: false })?.isDirectory()) rmSync(target, { force: true, recursive: true });
  for (let dir = dirname(target); dir.startsWith(root) && dir !== root; dir = dirname(dir)) {
    const found = statSync(dir, { throwIfNoEntry: false });
    if (!found) continue;
    if (found.isDirectory()) break;
    rmSync(dir, { force: true });
  }
};

/** Makes the store hold what a path was, where no content is a file that was deleted. */
const put = (key: string, { path, content }: { path: string; content?: string }): void => {
  const root = treeOf(key);
  const target = join(root, storePath(path));
  clearShape(root, target);
  if (typeof content !== "string") {
    rmSync(target, { force: true, recursive: true });
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
};

const holds = (key: string, path: string): boolean => existsSync(join(treeOf(key), storePath(path)));

const contentOf = ({ key, sha, file }: StoredAt): string | undefined => {
  const blob = `${sha}:${file}`;
  return Git.holdsSync(treeOf(key), "cat-file", "-e", blob) ? Git.readSync(treeOf(key), "show", blob) : undefined;
};

const bytesOf = (key: string): number => Disk.bytesOfSync(treeOf(key));

// The store is a cache: every byte of it is rebuildable from the transcript, so dropping the coldest conversations costs nothing but the next rebuild.
const prune = (keep: number): Pruned => {
  if (!existsSync(home())) return { kept: [], dropped: [], bytes: 0 };
  const stores = readdirSync(home()).map((key) => ({ key, at: mtimeOf(indexOf(key)) ?? 0 }));
  const ranked = orderBy(stores, ["at"], ["desc"]).map(({ key }) => key);
  const kept = ranked.slice(0, keep);
  const dropped = ranked.slice(keep);
  for (const key of dropped) rmSync(dirOf(key), { recursive: true, force: true });
  return { kept, dropped, bytes: sumBy(kept, (key) => Disk.bytesOfSync(dirOf(key))) };
};

/** One git repository per conversation, holding each file it wrote as it stood after each turn. */
export const VersionStore = {
  EMPTY_TREE: "4b825dc642cb6eb9a060e54bf8d69288fbee4904",
  bytesOf,
  commit,
  contentOf,
  holds,
  init,
  locked,
  prune,
  put,
  read,
  treeOf,
  write,
};
