import { existsSync, mkdirSync, rmdirSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { maxBy } from "es-toolkit";
import z from "zod";
import { isDir, listDir, mtimeOf, readTextSafe, writeAtomic } from "../../../lib/file.ts";
import { Json } from "../../../lib/json.ts";
import type { BoardItem, BoardStatus } from "../../../shared/types/board.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Documents } from "../../db/documents.ts";
import { boardsHome, keyOf } from "../conversation/list/paths.ts";

export type Marked = { item: BoardItem } | { deny: "gone" | "busy" };
export type Claimed = { item: BoardItem } | { deny: "gone" | "busy" | "taken" | "none" | "user" | "waiting" };

export interface Claiming {
  sessionId: string;
  owner: string;
  id?: string;
}

export interface BoardCarry {
  from: string;
  to: string;
}

export interface BoardMarkOptions {
  sessionId: string;
  id: string;
  status: BoardStatus;
}

const LOCK_TRIES = 40;
const LOCK_WAIT_MS = 25;
const KEPT = "board-kept";
const CARRIED = /^(\d+\.json|\.highwatermark)$/;

const Item = z.object({
  id: z.string(),
  subject: z.string(),
  activeForm: z.string().optional(),
  status: z.enum(["pending", "in_progress", "completed"]),
  owner: z.string().optional(),
  blockedBy: z.array(z.string()).default([]),
});

type Item = z.infer<typeof Item>;

const KeptItems = z.array(
  z.object({
    id: z.string(),
    subject: z.string(),
    status: z.enum(["pending", "in_progress", "completed"]),
    doing: z.string().optional(),
    owner: z.string().optional(),
  }),
);

// Claude Code deletes every task about five seconds after the last one is done, and Undo has to bring the whole board back.
let finished: { sessionId: string; files: Map<string, string> } | undefined;

const namesIn = (dir: string): string[] => listDir(dir).filter((name) => name.endsWith(".json"));

// A task rewritten in place leaves its folder's own time alone, so a folder counts as written when any entry in it was.
const writtenAt = (dir: string): number =>
  Math.max(mtimeOf(dir) ?? 0, ...listDir(dir).map((name) => mtimeOf(join(dir, name)) ?? 0));

// Claude Code has named a session's task folder by its key or by its full id, switching between versions, so the one written last holds the board.
const folderOf = (sessionId: string): string | undefined => {
  const home = boardsHome();
  const folders = [join(home, `session-${keyOf(sessionId)}`), join(home, sessionId)].filter((dir) => isDir(dir));
  return maxBy(folders, writtenAt);
};

// Claude Code makes a session's folder at its first task, so a carry into a new session names it the way the newest folder is named.
const firstFolderOf = (sessionId: string): string => {
  const home = boardsHome();
  const newest = maxBy(listDir(home), (name) => mtimeOf(join(home, name)) ?? 0);
  return join(home, newest?.startsWith("session-") ? `session-${keyOf(sessionId)}` : sessionId);
};

/** Whose board a path under the boards' folder belongs to. */
const keyAt = (path: string): string => keyOf(path.replace(/^session-/, ""));

const fileOf = (sessionId: string, id: string): string | undefined => {
  const dir = folderOf(sessionId);
  return dir ? join(dir, `${id}.json`) : undefined;
};

const heldOf = (file: string): Item | undefined => Json.parse(Item, readTextSafe(file));

const itemOf = (file: string): BoardItem | undefined => {
  const item = heldOf(file);
  if (!item) return undefined;
  const { id, subject, status, activeForm, owner } = item;
  return { id, subject, status, ...filled({ doing: activeForm, owner }) };
};

const of = (sessionId: string): BoardItem[] => {
  const dir = folderOf(sessionId);
  if (!dir) return [];
  return namesIn(dir)
    .flatMap((name) => itemOf(join(dir, name)) ?? [])
    .toSorted((a, b) => Number(a.id) - Number(b.id));
};

const fieldsOn = (file: string, fields: Partial<Pick<BoardItem, "owner" | "status">>): BoardItem | undefined => {
  writeAtomic({
    path: file,
    text: JSON.stringify({ ...JSON.parse(readTextSafe(file) ?? "{}"), ...fields }, undefined, 2),
  });
  return itemOf(file);
};

// TaskUpdate reads, changes and writes a task under this same lock, so a mark taken outside it could be lost.
const underLock = async <T>(file: string, write: () => T): Promise<T | undefined> => {
  const lock = `${file}.lock`;
  for (let tries = 0; tries < LOCK_TRIES; tries += 1) {
    try {
      mkdirSync(lock);
    } catch {
      await sleep(LOCK_WAIT_MS);
      continue;
    }
    try {
      return write();
    } finally {
      rmdirSync(lock);
    }
  }
  return undefined;
};

const restored = (sessionId: string, name: string): void => {
  const dir = folderOf(sessionId);
  if (!dir || finished?.sessionId !== sessionId || !finished.files.has(name) || existsSync(join(dir, name))) return;
  for (const [one, text] of finished.files) writeAtomic({ path: join(dir, one), text });
  finished = undefined;
};

const keptIfFinished = (sessionId: string): void => {
  const dir = folderOf(sessionId);
  const items = of(sessionId);
  if (!dir || !items.length || items.some(({ status }) => status !== "completed")) return;
  finished = {
    sessionId,
    files: new Map(namesIn(dir).map((name) => [name, readTextSafe(join(dir, name)) ?? ""])),
  };
  Documents.put({ kind: KEPT, key: sessionId, value: items });
};

const keptOf = (sessionId: string): BoardItem[] =>
  Documents.get({ kind: KEPT, key: sessionId, schema: KeptItems }) ?? [];

const forget = (sessionId: string): void => {
  Documents.drop(KEPT, sessionId);
};

const carry = ({ from, to }: BoardCarry): void => {
  const kept = keptOf(from);
  if (kept.length) Documents.put({ kind: KEPT, key: to, value: kept });
  const dir = folderOf(from);
  const names = dir ? listDir(dir).filter((one) => CARRIED.test(one)) : [];
  if (!dir || !names.length) return;
  const into = folderOf(to) ?? firstFolderOf(to);
  for (const name of names) writeAtomic({ path: join(into, name), text: readTextSafe(join(dir, name)) ?? "" });
};

const mark = async ({ sessionId, id, status }: BoardMarkOptions): Promise<Marked> => {
  restored(sessionId, `${id}.json`);
  const file = fileOf(sessionId, id);
  if (!file || !itemOf(file)) return { deny: "gone" };
  const item = await underLock(file, () => fieldsOn(file, { status }));
  if (!item) return { deny: "busy" };
  keptIfFinished(sessionId);
  return { item };
};

const isFree = ({ status, owner }: Pick<BoardItem, "status" | "owner">): boolean => status === "pending" && !owner;

const TAG = /^\[(AI|USER|WAIT)\]/;

const tagOf = (subject: string): string | undefined => TAG.exec(subject)?.[1];

// A [USER] item is the user's own and a [WAIT] item waits on someone outside the team, so neither is an agent's to take.
const refusalOf = (subject: string): "user" | "waiting" | undefined => {
  const tag = tagOf(subject);
  if (tag === "USER") return "user";
  return tag === "WAIT" ? "waiting" : undefined;
};

const take = async ({ sessionId, id, owner }: Required<Claiming>): Promise<Claimed> => {
  const file = fileOf(sessionId, id);
  const item = file ? itemOf(file) : undefined;
  if (!file || !item) return { deny: "gone" };
  const refused = refusalOf(item.subject);
  if (refused) return { deny: refused };
  const got = await underLock(file, () => {
    const now = itemOf(file);
    if (!now || !isFree(now)) return "taken" as const;
    return fieldsOn(file, { owner, status: "in_progress" });
  });
  if (!got) return { deny: "busy" };
  return got === "taken" ? { deny: "taken" } : { item: got };
};

// A blocker Claude Code already deleted counts as done, since it deletes a board's tasks only once they all are.
const openTo = (sessionId: string): string[] => {
  const dir = folderOf(sessionId);
  if (!dir) return [];
  const items = namesIn(dir).flatMap((name) => heldOf(join(dir, name)) ?? []);
  const open = new Set(items.filter(({ status }) => status !== "completed").map(({ id }) => id));
  return items
    .filter((one) => isFree(one) && tagOf(one.subject) === "AI" && !one.blockedBy.some((blocker) => open.has(blocker)))
    .map(({ id }) => id)
    .toSorted((a, b) => Number(a) - Number(b));
};

const claim = async ({ sessionId, owner, id }: Claiming): Promise<Claimed> => {
  if (id) return take({ sessionId, id, owner });
  for (const next of openTo(sessionId)) {
    const took = await take({ sessionId, id: next, owner });
    if ("item" in took || took.deny === "busy") return took;
  }
  return { deny: "none" };
};

export const Board = { carry, claim, forget, keep: keptIfFinished, keptOf, keyAt, mark, of };
