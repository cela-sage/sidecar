import { dirname, join, relative, sep } from "node:path";
import { uniq } from "es-toolkit";
import { isDir, isInside } from "../../../../lib/file.ts";
import { Env } from "../../../../lib/env.ts";
import { Pace } from "../../../../lib/pace.ts";
import { realOf, Sidecar } from "../../../../lib/sidecar/paths.ts";
import type { FolderChanged } from "../../../../shared/types/events.ts";
import * as Events from "../../../db/events.ts";
import { LiveTurns } from "../../conversation/turn/live.ts";
import { ignoredOf, shownFolderOf } from "../../file/tree.ts";
import { Watched } from "../../file/watch.ts";
import { GitPlace } from "../../git/place.ts";

export interface FolderWatch {
  key: string;
  folders: string[];
}

interface Written {
  path: string;
  /** It came or went, so the folder it is in lists something else. */
  isListing: boolean;
}

interface Folder {
  root: string;
  /** What was written in it since it was last told of. */
  written: Map<string, boolean>;
  stops: (() => void)[];
}

interface Held {
  key: string;
  /** The folder the user knows the conversation by. */
  cwd: string;
  folders: Map<string, Promise<Folder>>;
  /** Its git moved, or the conversation went to another folder. */
  isMoved: boolean;
}

// Asking git about more than these costs more than one read too many.
const ASKS_MOST = 2000;
const NAMES_MOST = 200;
// Git also keeps objects, locks and logs in there, which its own reads write and nothing on screen shows.
const SHOWN_OF_GIT =
  /^(worktrees\/[^/]+|(worktrees\/[^/]+\/)?(HEAD|FETCH_HEAD|index|packed-refs|config|(refs|reftable|hooks)\/(?!.*\.lock$).+))$/;

const holds = new Map<string, Held>();

const seenIn = async ({ root, written }: Folder): Promise<Written[]> => {
  const rows = [...written].map(([path, isListing]) => ({ isListing, path }));
  written.clear();
  const asked = rows.length > ASKS_MOST ? [] : rows.map((one) => one.path);
  const ignored = await ignoredOf(root, asked);
  return rows.filter((one) => !ignored.has(one.path)).map((one) => ({ ...one, path: join(root, one.path) }));
};

// The page names a folder the way the conversation does, which can lead through a link where a watch says the real path.
const dirsOf = ({ cwd }: Held, written: Written[]): Pick<FolderChanged, "dirs"> => {
  const real = realOf(cwd);
  const dirs = uniq(written.filter((one) => one.isListing).map((one) => dirname(one.path)))
    .filter((dir) => isInside(real, dir))
    .map((dir) => join(cwd, relative(real, dir)));
  return dirs.length > NAMES_MOST ? {} : { dirs };
};

const tell = async (held: Held): Promise<void> => {
  const { isMoved, key } = held;
  held.isMoved = false;
  const written = (await Promise.all((await Promise.all(held.folders.values())).map(seenIn))).flat();
  if (!isMoved && !written.length) return;
  Events.publish({ topic: "folder.changed", key, data: { key, ...dirsOf(held, written) } });
};

const news = Pace.spaced({ apartMs: Env.news.folderMs, settleMs: Env.news.settleMs }, (key) => {
  const held = holds.get(key);
  if (held) tell(held).catch((error: unknown) => console.error("[files] could not tell what was written", error));
});

const move = (held: Held): void => {
  held.isMoved = true;
  news.soon(held.key);
};

const follow = async (held: Held, folder: string): Promise<Folder> => {
  const place = await GitPlace.at(folder);
  const root = place?.root ?? realOf(folder);
  const own = realOf(Sidecar.home());
  const written = new Map<string, boolean>();

  const onGit = (path: string): void => {
    if (!SHOWN_OF_GIT.test(path)) return;
    move(held);
  };

  // Each event is a row in Sidecar's own database, so hearing that one would never end.
  const onWritten = (path: string, isListing: boolean): void => {
    const [top, ...inner] = path.split(sep);
    if (top === ".git") return onGit(inner.join("/"));
    if (inner.includes(".git") || isInside(own, join(root, path))) return;
    written.set(path, isListing || !!written.get(path));
    news.soon(held.key);
  };

  const stops = [Watched.under(root, onWritten)];
  if (place && !isInside(root, place.common)) stops.push(Watched.under(place.common, onGit));
  return { root, stops, written };
};

const letGo = async (folder: Promise<Folder>): Promise<void> => {
  for (const stop of (await folder).stops) stop();
};

const drop = (key: string): void => {
  for (const folder of holds.get(key)?.folders.values() ?? []) void letGo(folder);
  holds.delete(key);
  news.drop(key);
};

/** Lets go of a conversation's folders a while after its last window closed, unless one opened it again. */
const left = (key: string): void => {
  setTimeout(() => LiveTurns.isWatched(key) || drop(key), Env.news.graceMs).unref();
};

const hold = (key: string): Held => {
  const held: Held = { cwd: shownFolderOf(key) ?? "", folders: new Map(), isMoved: false, key };
  holds.set(key, held);
  left(key);
  return held;
};

/** Tells of every write in these folders from now on, as long as a window has the conversation open. */
const watch = async ({ folders, key }: FolderWatch): Promise<void> => {
  const held = holds.get(key) ?? hold(key);
  for (const folder of folders)
    if (!held.folders.has(folder) && isDir(folder)) held.folders.set(folder, follow(held, folder));
  await Promise.all(held.folders.values());
};

/** Looks whether a conversation went to another folder, whose files and git are then the ones to show. */
const look = (): void => {
  for (const held of holds.values()) {
    const cwd = shownFolderOf(held.key);
    if (!cwd || cwd === held.cwd) continue;
    held.cwd = cwd;
    move(held);
  }
};

const close = (): void => {
  for (const key of holds.keys()) drop(key);
};

/** Hears what is written in the folder a conversation works in, whoever writes it, once a window has read it. */
export const FolderNews = { close, left, look, watch };
