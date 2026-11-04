import { EventEmitter } from "node:events";
import { closeSync, fstatSync, openSync, readSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { splitLines } from "../../../lib/text.ts";
import type { ConversationGrowth } from "./conversation.ts";
import { isKey, isSessionId, keyOf, projectsHome } from "./paths.ts";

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

function text(value: unknown): string | undefined {
  return typeof value === "string" && !!value.trim() ? value.trim() : undefined;
}

export function readWindow(path: string, from: Window, bytes: number): { text: string; whole: boolean } | undefined {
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
}

// Through the last whole line, so a record still being written is read on the next pass rather than cut in half.
export function readRange(path: string, from: number, to: number): { text: string; end: number } | undefined {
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
}

// The line the window cut in half is not a record; a transcript mid-write also ends in one.
export function usableLines(window: { text: string; whole: boolean }, from: Window): string[] {
  const lines = splitLines(window.text);
  if (window.whole) return lines;
  return from === "head" ? lines.slice(0, -1) : lines.slice(1);
}

function record(line: string): Record<string, unknown> | undefined {
  const trimmed = line.trim();
  if (!trimmed || trimmed[0] !== "{") return undefined;
  try {
    const value: unknown = JSON.parse(trimmed);
    return typeof value === "object" && !!value ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

const recordsIn = (window: { text: string; whole: boolean }, from: Window): Record<string, unknown>[] =>
  usableLines(window, from).flatMap((line) => {
    const parsed = record(line);
    return parsed ? [parsed] : [];
  });

export function readRecords(path: string, from: Window, bytes: number): Record<string, unknown>[] {
  const window = readWindow(path, from, bytes);
  return window ? recordsIn(window, from) : [];
}

// A sidechain record carries the subagent's own cwd, which is not the session's.
function ownRoot(path: string): { cwd?: string; gitBranch?: string } {
  for (const entry of readRecords(path, "head", HEAD_BYTES)) {
    if (entry.isSidechain === true) continue;
    const cwd = text(entry.cwd);
    if (cwd) return { cwd, gitBranch: text(entry.gitBranch) };
  }
  return {};
}

// Every rename appends another title record, so the last one in the file is the one in force.
function latestNames(path: string): string[] {
  let custom: string | undefined;
  let agent: string | undefined;
  let ai: string | undefined;
  for (const entry of readRecords(path, "tail", TAIL_BYTES)) {
    custom = text(entry.customTitle) || custom;
    agent = text(entry.agentName) || agent;
    ai = text(entry.aiTitle) || ai;
  }
  return [custom, agent, ai].filter((name): name is string => !!name);
}

const titled = new Map<string, { scanned: number; title?: string }>();

// A first turn can write megabytes after its title, which leaves the record behind the tail window.
export function customTitleOf({ path, size }: TranscriptRef): string | undefined {
  const known = titled.get(path);
  const seen = known && known.scanned <= size ? known : { scanned: 0, title: undefined };
  const read = readRange(path, seen.scanned, size);
  if (!read) return seen.title;
  let { title } = seen;
  for (const line of splitLines(read.text)) {
    if (line.includes('"customTitle"')) title = text(record(line)?.customTitle) || title;
  }
  titled.set(path, { scanned: read.end, title });
  return title;
}

export function titleBefore({ path, size }: TranscriptRef, other: string): string | undefined {
  let title: string | undefined;
  for (const line of splitLines(readRange(path, 0, size)?.text ?? "")) {
    const named = line.includes('"customTitle"') ? text(record(line)?.customTitle) : undefined;
    if (named && named !== other) title = named;
  }
  return title;
}

// Each row a /branch copies names the session it forked from, and a conversation that was never forked has none.
export function forkedFromOf({ path }: TranscriptRef): string | undefined {
  for (const entry of readRecords(path, "head", HEAD_BYTES)) {
    const from = text((entry.forkedFrom as Record<string, unknown> | undefined)?.sessionId);
    if (from) return from;
  }
  return undefined;
}

export interface Forkable {
  text: string;
  model?: string;
  version?: string;
}

function modelOf(entry: Record<string, unknown>): string | undefined {
  const message = entry.message as Record<string, unknown> | undefined;
  const model = text(message?.model);
  return model === "<synthetic>" ? undefined : model;
}

export function saidBy(entry: Record<string, unknown>): string {
  const { content } = (entry.message ?? {}) as Record<string, unknown>;
  if (typeof content === "string") return content;
  return Array.isArray(content) ? String((content[0] as Record<string, unknown> | undefined)?.text ?? "") : "";
}

export const isTurn = (entry: Record<string, unknown>): boolean => {
  if (entry.isSidechain === true) return false;
  if (entry.type === "assistant") return !!modelOf(entry);
  return entry.type === "user" && entry.isMeta !== true && !!saidBy(entry).trim() && !/^<(command-name|local-command-)/.test(saidBy(entry));
};

// A /clear writes its command, a caveat and the sidecar's note, and none of those is a conversation to resume.
export function hasTurn({ path }: TranscriptRef): boolean {
  const window = readWindow(path, "head", TURN_BYTES);
  if (!window) return false;
  return !window.whole || recordsIn(window, "head").some(isTurn);
}

// Resume opens at the newest last-prompt record, which lags a running turn, so the copy repoints it at the newest entry.
export function forkable(transcript: string): Forkable | undefined {
  const whole = transcript.slice(0, transcript.lastIndexOf("\n") + 1);
  const rows = splitLines(whole);
  let leaf: Record<string, unknown> | undefined;
  let pointer: Record<string, unknown> | undefined;
  let model: string | undefined;
  for (let at = rows.length - 1; at >= 0 && !(leaf && pointer && model); at -= 1) {
    const entry = record(rows[at] ?? "");
    if (!entry) continue;
    if (entry.type === "last-prompt") pointer ??= entry;
    if (typeof entry.uuid !== "string" || entry.isSidechain !== false) continue;
    leaf ??= entry;
    if (entry.type === "assistant") model ??= modelOf(entry);
  }
  if (!leaf) return undefined;
  const repointed = { type: "last-prompt", lastPrompt: "", sessionId: leaf.sessionId, ...pointer, leafUuid: leaf.uuid };
  return { text: `${whole}${JSON.stringify(repointed)}\n`, model, version: text(leaf.version) };
}

const cache = new Map<string, { size: number; mtimeMs: number; value: TranscriptIdentity }>();

export function identityOf(ref: TranscriptRef): TranscriptIdentity {
  const hit = cache.get(ref.path);
  if (hit && hit.size === ref.size && hit.mtimeMs === ref.mtimeMs) return hit.value;
  const value: TranscriptIdentity = { ...ownRoot(ref.path), names: latestNames(ref.path) };
  cache.set(ref.path, { size: ref.size, mtimeMs: ref.mtimeMs, value });
  return value;
}

function refOf(slug: string, file: string): TranscriptRef | undefined {
  const id = file.slice(0, -".jsonl".length);
  if (!isSessionId(id)) return undefined;
  const path = join(projectsHome(), slug, file);
  try {
    const stat = statSync(path);
    return { key: keyOf(id), id, slug, path, mtimeMs: stat.mtimeMs, size: stat.size };
  } catch {
    return undefined;
  }
}

// Subagent transcripts live one level deeper, so a flat read of each project folder skips them.
export function transcriptIndex(): Map<string, TranscriptRef> {
  let slugs: string[];
  try {
    slugs = readdirSync(projectsHome());
  } catch {
    return new Map();
  }
  const byKey = new Map<string, TranscriptRef>();
  for (const slug of slugs) {
    let files: string[];
    try {
      files = readdirSync(join(projectsHome(), slug));
    } catch {
      continue;
    }
    for (const file of files) {
      if (!file.endsWith(".jsonl")) continue;
      const ref = refOf(slug, file);
      if (!ref || !isKey(ref.key)) continue;
      const seen = byKey.get(ref.key);
      if (!seen || ref.mtimeMs > seen.mtimeMs) byKey.set(ref.key, ref);
    }
  }
  return byKey;
}
