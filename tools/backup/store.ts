import { constants, existsSync, lstatSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { cp } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { mapValues, uniq } from "es-toolkit";
import z from "zod";
import { listDir, readTextSafe } from "../../lib/file.ts";
import { Json } from "../../lib/json.ts";
import { Pace } from "../../lib/pace.ts";
import { Projects } from "../../lib/project/store.ts";
import { Lock } from "../../lib/server/lock.ts";
import { configRoot, Sidecar } from "../../lib/sidecar/paths.ts";
import { errorText } from "../../lib/text.ts";
import { filled } from "../../shared/utils/filled.ts";
import { When } from "../../shared/utils/when.ts";
import { Pieces, World } from "./pieces.ts";

const Note = z.object({
  at: z.number(),
  projects: z.array(z.string()),
  agents: z.number(),
  keys: z.array(z.string()),
  /** Set on the one a restore makes of what it replaces. */
  isBeforeRestore: z.boolean().optional(),
  pieces: Pieces,
});

export interface Backup extends z.infer<typeof Note> {
  name: string;
}

interface MakeOptions {
  /** Agents to hold besides those with a seat now, since a restore is about to put their files back. */
  also?: string[];
  isBeforeRestore?: boolean;
}

interface CopyOptions {
  from: string;
  to: string;
  piece: string;
  /** Leaves out what an install brings back. */
  isLean?: boolean;
}

const NOTE = "backup.json";
const MAKING = ".making";
const NEXT = ".next";
const ALL_PAGES = 2 ** 31 - 1;
const DATABASE = join("sidecar", "sidecar.db");

const folderOf = (name: string): string => join(Sidecar.backups(), name);
const flat = ({ own, records, chats, unsaved }: Pieces): string[] => [...own, ...records, ...chats, ...unsaved];

// A program's socket can't be copied, and a file Sidecar was still writing can be gone since its folder was listed.
const isCopied = (path: string): boolean => {
  const found = lstatSync(path, { throwIfNoEntry: false });
  return !!found && (found.isFile() || found.isDirectory() || found.isSymbolicLink());
};

// On APFS each file is a clone, so a copy takes no space until one side changes.
const copy = ({ from, to, piece, isLean }: CopyOptions): Promise<void> =>
  cp(join(from, piece), join(to, piece), {
    filter: (path) => isCopied(path) && !(isLean && basename(path) === "node_modules"),
    mode: constants.COPYFILE_FICLONE,
    preserveTimestamps: true,
    recursive: true,
    verbatimSymlinks: true,
  });

const copyAll = async ({ own, records, chats, unsaved }: Pieces, places: Omit<CopyOptions, "piece">): Promise<void> => {
  for (const piece of [...own, ...records, ...chats]) await copy({ ...places, piece });
  for (const piece of unsaved) await copy({ ...places, piece, isLean: true });
};

// Page by page in one step, because a VACUUM renumbers the rows the search index points at, and then with no log beside it, so it is one file.
const copyDatabase = async (to: string): Promise<void> => {
  const live = new DatabaseSync(join(configRoot(), DATABASE), { readOnly: true });
  mkdirSync(dirname(join(to, DATABASE)), { recursive: true });
  await backup(live, join(to, DATABASE), { rate: ALL_PAGES }).finally(() => live.close());
  const copied = new DatabaseSync(join(to, DATABASE));
  copied.exec("PRAGMA journal_mode = DELETE");
  copied.close();
};

const read = (name: string): Backup | undefined => {
  const note = Json.parse(Note, readTextSafe(join(folderOf(name), NOTE)));
  return note && { name, ...note };
};

/** Every finished backup, the newest first. */
const all = (): Backup[] =>
  listDir(Sidecar.backups())
    .flatMap((name) => read(name) ?? [])
    .toSorted((one, other) => other.at - one.at);

const isThere = (): boolean => existsSync(join(configRoot(), DATABASE));

// Some keep their whole Claude folder in git, and the chats in here must never reach a remote.
const openHome = (): void => {
  mkdirSync(Sidecar.backups(), { mode: 0o700, recursive: true });
  writeFileSync(join(Sidecar.backups(), ".gitignore"), "*\n");
};

const alone = <T>(run: () => Promise<T>): Promise<T> => {
  openHome();
  return Lock.around({
    file: folderOf("turn"),
    run,
    waited: (seconds) => console.info(`waited ${seconds} s for another backup or restore`),
  });
};

const clear = (name: string): void => rmSync(folderOf(name), { force: true, recursive: true });

// Renamed at the end, so one that stopped halfway is never taken for a backup, and it waits out a second that already named one.
const make = async ({ also = [], isBeforeRestore }: MakeOptions = {}): Promise<Backup> => {
  if (!isThere()) throw new Error(`there is no Sidecar in ${Sidecar.home()} to back up`);
  await Pace.until(() => !existsSync(folderOf(When.file())), { every: 100, within: 2000 });
  const at = Date.now();
  const name = When.file(at);
  const to = folderOf(MAKING);
  clear(MAKING);
  try {
    await copyDatabase(to);
    const { count: agents, keys: own } = World.agentsIn(join(to, DATABASE));
    const keys = uniq([...own, ...also]);
    const found = await World.find(keys);
    await copyAll(found, { from: configRoot(), to });
    const pieces = mapValues(found, (paths) => paths.filter((path) => existsSync(join(to, path))));
    const projects = Projects.list().map((one) => one.name);
    const note = { at, projects, agents, keys, ...filled({ isBeforeRestore }), pieces };
    writeFileSync(join(to, NOTE), JSON.stringify(note));
    renameSync(to, folderOf(name));
    return { name, ...note };
  } finally {
    clear(MAKING);
  }
};

/** The agents that would be left without Sidecar, or lose their files, if a restore ran under them. */
const awakeUnder = ({ keys }: Backup): number =>
  World.awakeOf([...keys, ...(isThere() ? World.agentsIn(join(configRoot(), DATABASE)).keys : [])]);

/** Copies a backup beside the live files, so whatever is wrong with it shows before anything is replaced. */
const stage = async ({ name, pieces }: Backup): Promise<void> => {
  const places = { from: folderOf(name), to: folderOf(NEXT) };
  await copyAll(pieces, places);
  await copy({ ...places, piece: DATABASE });
  const lost = [...flat(pieces), DATABASE].find((piece) => !existsSync(join(places.to, piece)));
  if (lost) throw new Error(`the backup ${name} has lost its ${lost}, so nothing was put back`);
};

const put = (piece: string): void => {
  const to = join(configRoot(), piece);
  mkdirSync(dirname(to), { recursive: true });
  rmSync(to, { force: true, recursive: true });
  renameSync(join(folderOf(NEXT), piece), to);
};

// A log left beside another database would be written into it, so the two go with the one they belong to.
const swap = ({ pieces }: Backup, now?: Backup): void => {
  const going = [...World.own(), ...(now?.pieces.records ?? []), DATABASE, `${DATABASE}-shm`, `${DATABASE}-wal`];
  try {
    for (const piece of going) rmSync(join(configRoot(), piece), { force: true, recursive: true });
    for (const piece of [...pieces.own, ...pieces.records, ...pieces.chats, DATABASE]) put(piece);
    for (const piece of pieces.unsaved) if (!existsSync(join(configRoot(), piece))) put(piece);
  } catch (error) {
    const back = now ? `, and pnpm restore ${now.name} puts back what was there` : "";
    throw new Error(`the restore stopped halfway: ${errorText(error)}${back}`, { cause: error });
  }
};

/** Puts a backup in the place of what is there now, once that is backed up itself, and gives the backup of it. */
const putBack = async (chosen: Backup): Promise<Backup | undefined> => {
  clear(NEXT);
  try {
    await stage(chosen);
    const now = isThere() ? await make({ also: chosen.keys, isBeforeRestore: true }) : undefined;
    swap(chosen, now);
    return now;
  } finally {
    clear(NEXT);
  }
};

export const Backups = {
  all,
  awakeUnder,
  make: (): Promise<Backup> => alone(make),
  putBack: (chosen: Backup): Promise<Backup | undefined> => alone(() => putBack(chosen)),
};
