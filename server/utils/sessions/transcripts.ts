import { EventEmitter } from "node:events";
import { closeSync, fstatSync, openSync, readSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { splitLines } from "../../../lib/text.ts";
import { Json } from "../../../lib/json.ts";
import type { ConversationGrowth } from "./conversation.ts";
import { isSessionId, keyOf, projectsHome } from "./paths.ts";
import { listDir } from "../../../lib/files.ts";

// Identity sits in the first records written; the current name sits in the last.
const HEAD_BYTES = 64 * 1024;
const TAIL_BYTES = 256 * 1024;
const TURN_BYTES = 1024 * 1024;

export interface TranscriptRef {
  key: string;
  id: string;
  slug: string;
  path: string;
  mtimeMs: number;
  size: number;
}

export type TranscriptGrowth = Pick<TranscriptRef, "key" | "path">;

export const transcripts = new EventEmitter<{ grew: [TranscriptGrowth]; turned: [ConversationGrowth] }>();

export interface TranscriptIdentity {
  cwd?: string;
  gitBranch?: string;
  // Best first. Plural because the best candidate can still turn out to be a rendered id.
  names: string[];
}

type Window = "head" | "tail";

export interface TranscriptWindowOptions {
  path: string;
  from: Window;
  bytes: number;
}

export interface TranscriptRangeOptions {
  path: string;
  from: number;
  to: number;
}

export const readWindow = ({
  path,
  from,
  bytes,
}: TranscriptWindowOptions): { text: string; whole: boolean } | undefined => {
  try {
    const fd = openSync(path, "r");
    try {
      const size = fstatSync(fd).size;
      const length = Math.min(bytes, size);
      const buffer = Buffer.allocUnsafe(length);
      readSync(fd, buffer, 0, length, from === "head" ? 0 : size - length);
      return { text: buffer.toString("utf8"), whole: length === size };
    } finally {
      closeSync(fd);
    }
  } catch {
    return undefined;
  }
};

// Through the last whole line, so a record still being written is read on the next pass rather than cut in half.
export const readRange = ({ path, from, to }: TranscriptRangeOptions): { text: string; end: number } | undefined => {
  try {
    const fd = openSync(path, "r");
    try {
      const size = Math.min(fstatSync(fd).size, to);
      if (size <= from) return { text: "", end: size };
      const buffer = Buffer.alloc(size - from);
      readSync(fd, buffer, 0, buffer.length, from);
      const whole = buffer.lastIndexOf(0x0a) + 1;
      return { text: buffer.subarray(0, whole).toString("utf8"), end: from + whole };
    } finally {
      closeSync(fd);
    }
  } catch {
    return undefined;
  }
};

// The line the window cut in half is not a record; a transcript mid-write also ends in one.
export const usableLines = (window: { text: string; whole: boolean }, from: Window): string[] => {
  const lines = splitLines(window.text);
  if (window.whole) return lines;
  return from === "head" ? lines.slice(0, -1) : lines.slice(1);
};

const recordsIn = (window: { text: string; whole: boolean }, from: Window): Record<string, unknown>[] =>
  usableLines(window, from).flatMap((line) => {
    const parsed = Json.recordOf(line);
    return parsed ? [parsed] : [];
  });

export const readRecords = ({ path, from, bytes }: TranscriptWindowOptions): Record<string, unknown>[] => {
  const window = readWindow({ path, from, bytes });
  return window ? recordsIn(window, from) : [];
};

// A sidechain record carries the subagent's own cwd, which is not the session's.
const ownRoot = (path: string): { cwd?: string; gitBranch?: string } => {
  for (const entry of readRecords({ path, from: "head", bytes: HEAD_BYTES })) {
    if (entry.isSidechain === true) continue;
    const cwd = Json.text(entry.cwd);
    if (cwd) return { cwd, gitBranch: Json.text(entry.gitBranch) };
  }
  return {};
};

// Every rename appends another title record, so the last one in the file is the one in force.
const latestNames = (path: string): string[] => {
  let custom: string | undefined;
  let agent: string | undefined;
  let ai: string | undefined;
  for (const entry of readRecords({ path, from: "tail", bytes: TAIL_BYTES })) {
    custom = Json.text(entry.customTitle) || custom;
    agent = Json.text(entry.agentName) || agent;
    ai = Json.text(entry.aiTitle) || ai;
  }
  return [custom, agent, ai].filter((name): name is string => !!name);
};

const titled = new Map<string, { scanned: number; title?: string }>();

// A first turn can write megabytes after its title, which leaves the record behind the tail window.
export const customTitleOf = ({ path, size }: TranscriptRef): string | undefined => {
  const known = titled.get(path);
  const seen = known && known.scanned <= size ? known : { scanned: 0, title: undefined };
  const read = readRange({ path, from: seen.scanned, to: size });
  if (!read) return seen.title;
  let { title } = seen;
  for (const line of splitLines(read.text)) {
    if (line.includes('"customTitle"')) title = Json.text(Json.recordOf(line)?.customTitle) || title;
  }
  titled.set(path, { scanned: read.end, title });
  return title;
};

export const titleBefore = ({ path, size }: TranscriptRef, other: string): string | undefined => {
  let title: string | undefined;
  for (const line of splitLines(readRange({ path, from: 0, to: size })?.text ?? "")) {
    const named = line.includes('"customTitle"') ? Json.text(Json.recordOf(line)?.customTitle) : undefined;
    if (named && named !== other) title = named;
  }
  return title;
};

// Each row a /branch copies names the session it forked from, and a conversation that was never forked has none.
export const forkedFromOf = ({ path }: TranscriptRef): string | undefined => {
  for (const entry of readRecords({ path, from: "head", bytes: HEAD_BYTES })) {
    const from = Json.text(Json.record(entry.forkedFrom)?.sessionId);
    if (from) return from;
  }
  return undefined;
};

const modelOf = (entry: Record<string, unknown>): string | undefined => {
  const message = Json.record(entry.message);
  const model = Json.text(message?.model);
  return model === "<synthetic>" ? undefined : model;
};

export const saidBy = (entry: Record<string, unknown>): string => {
  const content = Json.record(entry.message)?.content;
  if (typeof content === "string") return content;
  return Array.isArray(content) ? String(Json.record(content[0])?.text ?? "") : "";
};

export const isTurn = (entry: Record<string, unknown>): boolean => {
  if (entry.isSidechain === true) return false;
  if (entry.type === "assistant") return !!modelOf(entry);
  return (
    entry.type === "user" &&
    entry.isMeta !== true &&
    !!saidBy(entry).trim() &&
    !/^<(command-name|local-command-)/.test(saidBy(entry))
  );
};

// A /clear writes its command, a caveat and the sidecar's note, and none of those is a conversation to resume.
export const hasTurn = ({ path }: TranscriptRef): boolean => {
  const window = readWindow({ path, from: "head", bytes: TURN_BYTES });
  if (!window) return false;
  return !window.whole || recordsIn(window, "head").some(isTurn);
};

const cache = new Map<string, { size: number; mtimeMs: number; value: TranscriptIdentity }>();

export const identityOf = (ref: TranscriptRef): TranscriptIdentity => {
  const hit = cache.get(ref.path);
  if (hit && hit.size === ref.size && hit.mtimeMs === ref.mtimeMs) return hit.value;
  const value: TranscriptIdentity = { ...ownRoot(ref.path), names: latestNames(ref.path) };
  cache.set(ref.path, { size: ref.size, mtimeMs: ref.mtimeMs, value });
  return value;
};

const refAt = (path: string): TranscriptRef | undefined => {
  const id = basename(path, ".jsonl");
  if (!isSessionId(id)) return undefined;
  try {
    const { mtimeMs, size } = statSync(path);
    return { key: keyOf(id), id, slug: basename(dirname(path)), path, mtimeMs, size };
  } catch {
    return undefined;
  }
};

// Subagent transcripts live one level deeper, so a flat read of each project folder skips them.
const walk = (): Map<string, TranscriptRef> => {
  const byKey = new Map<string, TranscriptRef>();
  for (const slug of listDir(projectsHome())) {
    for (const file of listDir(join(projectsHome(), slug))) {
      const ref = refAt(join(projectsHome(), slug, file));
      const seen = ref && byKey.get(ref.key);
      if (ref && (!seen || ref.mtimeMs > seen.mtimeMs)) byKey.set(ref.key, ref);
    }
  }
  return byKey;
};

let kept: Map<string, TranscriptRef> | undefined;
let isWatched = false;

// A removed transcript can hide an older one under the same key, so only a fresh walk finds what is left.
const noteGrowth = ({ key, path }: TranscriptGrowth): void => {
  if (!kept) return;
  const seen = kept.get(key);
  const ref = refAt(path);
  if (!ref) {
    if (seen?.path === path) kept = undefined;
    return;
  }
  if (!seen || seen.path === path || ref.mtimeMs > seen.mtimeMs) kept.set(key, ref);
};

// The folder's watch reports every write, so while it runs the folders are walked once and each write stats one file.
export const transcriptIndex = (): ReadonlyMap<string, TranscriptRef> => {
  if (!isWatched) return walk();
  kept ??= walk();
  return kept;
};

export const watchIndex = (isOn: boolean): void => {
  isWatched = isOn;
  kept = undefined;
  if (isOn) transcripts.on("grew", noteGrowth);
  else transcripts.off("grew", noteGrowth);
};
