import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { type FSWatcher as FolderWatcher, mkdirSync, watch as watchFolder } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { type FSWatcher, watch } from "chokidar";
import { isDir, isInside, nearestDir } from "../../../lib/file.ts";

export interface FileChange {
  hash: string;
  isOwn: boolean;
  path: string;
}

export interface FolderEntry {
  size: number;
  mtimeMs: number;
}

interface Folder {
  entries?: Map<string, FolderEntry>;
  read: Promise<unknown>;
  stale: Set<string>;
  watcher?: FolderWatcher;
}

// Hashing a long video on every change would cost more than reloading it, so a large file is known by its size and time.
const HASH_LIMIT = 8 * 1024 * 1024;

const changes = new EventEmitter<{ changed: [FileChange] }>().setMaxListeners(0);
const holds = new Map<string, number>();
const owned = new Map<string, string>();
let watcher: FSWatcher | undefined;

const signatureOf = async (path: string): Promise<string> => {
  const { mtimeMs, size } = await stat(path);
  if (size > HASH_LIMIT) return `${size}:${mtimeMs}`;
  return createHash("sha1")
    .update(await readFile(path))
    .digest("hex");
};

const announce = async (path: string): Promise<void> => {
  const hash = await signatureOf(path).catch(() => "");
  if (!hash) return;
  changes.emit("changed", { hash, isOwn: owned.get(path) === hash, path });
};

const watcherOf = (): FSWatcher => {
  watcher ??= watch([], { awaitWriteFinish: { pollInterval: 40, stabilityThreshold: 120 }, ignoreInitial: true })
    .on("change", (path) => void announce(path))
    .on("add", (path) => void announce(path))
    .on("error", (error) => console.error("[watched] a file watch failed", error));
  return watcher;
};

const hold = (path: string, onChange: (change: FileChange) => void): (() => void) => {
  const held = holds.get(path) ?? 0;
  holds.set(path, held + 1);
  if (!held) watcherOf().add(path);
  const listener = (change: FileChange): void => {
    if (change.path === path) onChange(change);
  };
  changes.on("changed", listener);
  return () => {
    changes.off("changed", listener);
    const left = (holds.get(path) ?? 1) - 1;
    if (left) return void holds.set(path, left);
    holds.delete(path);
    owned.delete(path);
    watcher?.unwatch(path);
  };
};

const own = (path: string, hash: string): void => {
  owned.set(path, hash);
};

const folders = new Map<string, Folder>();

const entryOf = async (path: string): Promise<FolderEntry | undefined> => {
  const stats = await stat(path).catch(() => undefined);
  return stats?.isFile() ? { size: stats.size, mtimeMs: stats.mtimeMs } : undefined;
};

const listed = async (dir: string): Promise<Map<string, FolderEntry>> => {
  const names = await readdir(dir).catch((): string[] => []);
  const found = await Promise.all(names.map((name) => entryOf(join(dir, name))));
  return new Map(
    names.flatMap((name, i): [string, FolderEntry][] => {
      const entry = found[i];
      return entry ? [[name, entry]] : [];
    }),
  );
};

// One fs.watch on the folder, where chokidar would hold a handle on each of its files.
const folderOf = (dir: string): Folder => {
  const held = folders.get(dir);
  if (held) return held;
  const folder: Folder = { read: Promise.resolve(), stale: new Set() };
  folders.set(dir, folder);
  const lose = (error: unknown): void => {
    console.error(`[watched] ${dir} is not watched, so each read lists it`, error);
    folder.watcher?.close();
    folder.watcher = undefined;
    folder.entries = undefined;
  };
  try {
    folder.watcher = watchFolder(dir, (_, name) => {
      if (name) folder.stale.add(name);
      else folder.entries = undefined;
    }).on("error", lose);
  } catch (error) {
    lose(error);
  }
  return folder;
};

interface CatchUp {
  after: Promise<unknown>;
  dir: string;
  folder: Folder;
}

const caughtUp = async ({ after, dir, folder }: CatchUp): Promise<ReadonlyMap<string, FolderEntry>> => {
  await after;
  const held = folder.entries;
  if (!held || !folder.watcher) {
    folder.stale.clear();
    const fresh = await listed(dir);
    if (folder.watcher) folder.entries = fresh;
    return fresh;
  }
  const names = [...folder.stale];
  folder.stale.clear();
  const found = await Promise.all(names.map((name) => entryOf(join(dir, name))));
  for (const [i, name] of names.entries()) {
    const entry = found[i];
    if (entry) held.set(name, entry);
    else held.delete(name);
  }
  return held;
};

const entries = (dir: string): Promise<ReadonlyMap<string, FolderEntry>> => {
  const folder = folderOf(dir);
  const read = caughtUp({ after: folder.read, dir, folder });
  folder.read = read.catch(() => undefined);
  return read;
};

// The watch reports a write tens of milliseconds late, so the server marks its own writes at once.
const wrote = (path: string): void => {
  folders.get(dirname(path))?.stale.add(basename(path));
};

const forget = (dir: string): void => {
  const folder = folders.get(dir);
  if (folder) folder.entries = undefined;
};

const under = (dir: string, heard: (path: string, isListing: boolean) => void): (() => void) => {
  const lose = (error: unknown): void => console.error(`[watched] nothing written under ${dir} is heard`, error);
  try {
    mkdirSync(dir, { mode: 0o700, recursive: true });
    const folder = watchFolder(dir, { recursive: true }, (how, path) => heard(path ?? "", how === "rename"));
    folder.on("error", (error) => {
      lose(error);
      folder.close();
    });
    return () => folder.close();
  } catch (error) {
    lose(error);
    return () => undefined;
  }
};

const toward = (path: string, heard: () => void): (() => void) => {
  let dir = "";
  let folder: FolderWatcher | undefined;

  const stop = (): void => {
    folder?.close();
    folder = undefined;
  };

  const lose = (error: unknown): void => {
    console.error(`[watched] ${path} is not watched`, error);
    stop();
  };

  const follow = (): void => {
    const now = nearestDir(dirname(path));
    if (now === dir) return;
    stop();
    dir = now;
    try {
      folder = watchFolder(dir, (_, name) => onChange(name ?? "")).on("error", lose);
    } catch (error) {
      lose(error);
    }
  };

  const onChange = (name: string): void => {
    if (name && isDir(dir) && !isInside(join(dir, name), path)) return;
    follow();
    heard();
  };

  follow();
  return stop;
};

const each = (watch: (path: string) => () => void): ((paths: Iterable<string>) => void) => {
  const held = new Map<string, () => void>();
  return (paths) => {
    const wanted = new Set(paths);
    for (const [path, stop] of held) {
      if (wanted.has(path)) continue;
      stop();
      held.delete(path);
    }
    for (const path of wanted) if (!held.has(path)) held.set(path, watch(path));
  };
};

/** On the file itself, since a folder's watch tells of a write only once the program closes the file. */
const next = (path: string, heard: () => void): (() => void) => {
  const file = watchFolder(path, () => {
    file.close();
    heard();
  }).on("error", (error) => {
    console.error(`[watched] ${path} is not watched`, error);
    file.close();
  });
  return () => file.close();
};

const close = async (): Promise<void> => {
  await watcher?.close();
  watcher = undefined;
  for (const folder of folders.values()) folder.watcher?.close();
  folders.clear();
};

export const Watched = { close, each, entries, forget, hold, next, own, signatureOf, toward, under, wrote };
