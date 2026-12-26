import { closeSync, fstatSync, openSync, readSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import z from "zod";
import type { KeptMap } from "../../../db/documents.ts";
import { splitLines } from "../../../../lib/text.ts";
import { Json } from "../../../../lib/json.ts";
import { isSessionId, keyOf, projectsHome } from "./paths.ts";
import { listDir } from "../../../../lib/file.ts";

// Identity sits in the first records written; the current name sits in the last.
const HEAD_BYTES = 64 * 1024;
const TAIL_BYTES = 256 * 1024;
const TURN_BYTES = 1024 * 1024;
const BACK_CHUNK_BYTES = 1024 * 1024;
const ROW_BYTES = 64 * 1024;
const WALK_AGAIN_MS = 30_000;

export interface TranscriptRef {
  key: string;
  id: string;
  slug: string;
  path: string;
  mtimeMs: number;
  size: number;
}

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

const readWindow = ({ path, from, bytes }: TranscriptWindowOptions): { text: string; whole: boolean } | undefined => {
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

/** The row that starts at this byte. */
export const rowAt = (path: string, from: number): Record<string, unknown> | undefined => {
  const size = statSync(path, { throwIfNoEntry: false })?.size ?? 0;
  for (let bytes = ROW_BYTES; from < size; bytes *= 4) {
    const [line] = splitLines(readRange({ path, from, to: from + bytes })?.text ?? "");
    if (line || from + bytes >= size) return line ? Json.recordOf(line) : undefined;
  }
  return undefined;
};

export interface ReadBackOptions {
  path: string;
  from: number;
  to: number;
  mark: Buffer;
  visit: (line: Buffer, at: number) => boolean;
}

// Each whole line holding the mark, newest first with the byte it starts at, until `visit` says stop; `end` is past the last whole line.
export const readBack = ({ path, from, to, mark, visit }: ReadBackOptions): { end: number } | undefined => {
  try {
    const fd = openSync(path, "r");
    try {
      let end = to;
      let cut: Buffer | undefined;
      let whole: number | undefined;
      while (end > from) {
        const start = Math.max(from, end - BACK_CHUNK_BYTES);
        const chunk = Buffer.allocUnsafe(end - start);
        readSync(fd, chunk, 0, chunk.length, start);
        end = start;
        let text = cut ? Buffer.concat([chunk, cut]) : chunk;
        if (!whole) {
          const last = text.lastIndexOf(0x0a);
          if (last < 0) continue;
          whole = start + last + 1;
          text = text.subarray(0, last + 1);
        }
        const first = start === from ? 0 : text.indexOf(0x0a) + 1;
        cut = text.subarray(0, first);
        let at = text.lastIndexOf(mark);
        while (at >= first) {
          const lineStart = text.lastIndexOf(0x0a, at) + 1;
          if (visit(text.subarray(lineStart, text.indexOf(0x0a, at)), start + lineStart)) return { end: whole };
          at = lineStart ? text.lastIndexOf(mark, lineStart - 1) : -1;
        }
      }
      return { end: whole ?? from };
    } finally {
      closeSync(fd);
    }
  } catch {
    return undefined;
  }
};

// The line the window cut in half is not a record; a transcript mid-write also ends in one.
const usableLines = (window: { text: string; whole: boolean }, from: Window): string[] => {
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

// A /clear writes its command, a caveat and Sidecar's note, and none of those is a conversation to resume.
export const hasTurn = ({ path }: TranscriptRef): boolean => {
  const window = readWindow({ path, from: "head", bytes: TURN_BYTES });
  if (!window) return false;
  return !window.whole || recordsIn(window, "head").some(isTurn);
};

export const Identified = z.object({
  size: z.number(),
  mtimeMs: z.number(),
  value: z.object({ cwd: z.string().optional(), gitBranch: z.string().optional(), names: z.array(z.string()) }),
}) satisfies z.ZodType<{ size: number; mtimeMs: number; value: TranscriptIdentity }>;
export type Identified = z.infer<typeof Identified>;

let identities: KeptMap<Identified> = new Map();

// The server keeps them in its database, so after a restart only a transcript that changed is read again.
export const keepIdentities = (store: KeptMap<Identified>): void => {
  identities = store;
};

export const identityOf = (ref: TranscriptRef): TranscriptIdentity => {
  const hit = identities.get(ref.path);
  if (hit && hit.size === ref.size && hit.mtimeMs === ref.mtimeMs) return hit.value;
  const value: TranscriptIdentity = { ...ownRoot(ref.path), names: latestNames(ref.path) };
  identities.set(ref.path, { size: ref.size, mtimeMs: ref.mtimeMs, value });
  return value;
};

// A session's subagents sit in a folder named by its id beside its transcript, which only the extension tells apart.
const refAt = (path: string): TranscriptRef | undefined => {
  const id = path.endsWith(".jsonl") ? basename(path, ".jsonl") : "";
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
let walkedAt = 0;

/** Every transcript on disk, by key. */
export const allTranscripts = (): ReadonlyMap<string, TranscriptRef> => {
  kept = walk();
  walkedAt = Date.now();
  return kept;
};

/** The mod names the transcript of a conversation it speaks for, so a new one is known without a walk. */
export const noteTranscript = (path: string): void => {
  const ref = dirname(dirname(path)) === projectsHome() ? refAt(path) : undefined;
  if (ref) kept?.set(ref.key, ref);
};

// A transcript grows while its conversation runs, so its size is read as it is asked for, and only a key nobody named walks the folders.
export const transcriptOf = (key: string): TranscriptRef | undefined => {
  const known = (kept ?? allTranscripts()).get(key);
  const ref = known && refAt(known.path);
  if (ref) return ref;
  if (!known && Date.now() - walkedAt < WALK_AGAIN_MS) return undefined;
  return allTranscripts().get(key);
};
