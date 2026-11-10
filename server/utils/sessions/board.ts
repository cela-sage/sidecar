import { existsSync, mkdirSync, readdirSync, renameSync, rmdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import type { BoardItem, BoardStatus } from "../../../shared/types/turn.ts";
import { Documents } from "../../db/documents.ts";

export type Marked = { item: BoardItem } | { deny: "gone" | "busy" };
export type Claimed = { item: BoardItem } | { deny: "gone" | "busy" | "taken" | "none" };

export interface Claiming {
  sessionId: string;
  owner: string;
  id?: string;
}

const LOCK_TRIES = 40;
const LOCK_WAIT_MS = 25;
const KEPT = "board-kept";

const Item = z.object({
  id: z.string(),
  subject: z.string(),
  activeForm: z.string().optional(),
  status: z.enum(["pending", "in_progress", "completed"]),
  owner: z.string().optional(),
});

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

const folderOf = (sessionId: string): string => join(configRoot(), "tasks", sessionId);

const itemOf = (file: string): BoardItem | undefined => {
  try {
    const { id, subject, status, activeForm, owner } = Item.parse(JSON.parse(readTextSafe(file) ?? ""));
    return { id, subject, status, ...(activeForm ? { doing: activeForm } : {}), ...(owner ? { owner } : {}) };
  } catch {
    return undefined;
  }
};

const namesIn = (dir: string): string[] => {
  try {
    return readdirSync(dir).filter((name) => name.endsWith(".json"));
  } catch {
    return [];
  }
};

const of = (sessionId: string): BoardItem[] => {
  const dir = folderOf(sessionId);
  return namesIn(dir)
    .flatMap((name) => itemOf(join(dir, name)) ?? [])
    .toSorted((a, b) => Number(a.id) - Number(b.id));
};

const written = (file: string, text: string): void => {
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, text);
  renameSync(temp, file);
};

const fieldsOn = (file: string, fields: Partial<Pick<BoardItem, "owner" | "status">>): BoardItem | undefined => {
  written(file, JSON.stringify({ ...JSON.parse(readTextSafe(file) ?? "{}"), ...fields }, null, 2));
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
  if (finished?.sessionId !== sessionId || !finished.files.has(name) || existsSync(join(dir, name))) return;
  mkdirSync(dir, { recursive: true });
  for (const [one, text] of finished.files) written(join(dir, one), text);
  finished = undefined;
};

const keptIfFinished = (sessionId: string): void => {
  const dir = folderOf(sessionId);
  const items = of(sessionId);
  if (!items.length || items.some(({ status }) => status !== "completed")) return;
  finished = {
    sessionId,
    files: new Map(namesIn(dir).map((name) => [name, readTextSafe(join(dir, name)) ?? ""])),
  };
  Documents.put(KEPT, sessionId, items);
};

const keptOf = (sessionId: string): BoardItem[] => Documents.get(KEPT, sessionId, KeptItems) ?? [];

const forget = (sessionId: string): void => {
  Documents.drop(KEPT, sessionId);
};

const mark = async (sessionId: string, id: string, status: BoardStatus): Promise<Marked> => {
  const name = `${id}.json`;
  restored(sessionId, name);
  const file = join(folderOf(sessionId), name);
  if (!itemOf(file)) return { deny: "gone" };
  const item = await underLock(file, () => fieldsOn(file, { status }));
  if (!item) return { deny: "busy" };
  keptIfFinished(sessionId);
  return { item };
};

const isFree = ({ status, owner }: BoardItem): boolean => status === "pending" && !owner;

const take = async (sessionId: string, id: string, owner: string): Promise<Claimed> => {
  const file = join(folderOf(sessionId), `${id}.json`);
  if (!itemOf(file)) return { deny: "gone" };
  const got = await underLock(file, () => {
    const now = itemOf(file);
    if (!now || !isFree(now)) return "taken" as const;
    return fieldsOn(file, { owner, status: "in_progress" });
  });
  if (!got) return { deny: "busy" };
  return got === "taken" ? { deny: "taken" } : { item: got };
};

const claim = async ({ sessionId, owner, id }: Claiming): Promise<Claimed> => {
  if (id) return take(sessionId, id, owner);
  for (const { id: next } of of(sessionId).filter(isFree)) {
    const took = await take(sessionId, next, owner);
    if ("item" in took || took.deny === "busy") return took;
  }
  return { deny: "none" };
};

export const Board = { claim, forget, keep: keptIfFinished, keptOf, mark, of };
