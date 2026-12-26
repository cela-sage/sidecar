import { EventEmitter } from "node:events";
import z from "zod";
import { Json } from "../../../../lib/json.ts";
import type { LiveBlock, LivePost } from "../../../../shared/types/conversation/turn/live.ts";
import { createClosing, type Closing } from "../../../../shared/utils/conversation/closing.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { noteTranscript, transcriptOf, type TranscriptRef } from "../list/transcripts.ts";
import { OwnReloads } from "../row/reload.ts";
import { createTurnReader, settle, type ConversationTurn, type TurnReader } from "./chat.ts";

const Block = z.object({
  kind: z.enum(["text", "thinking", "tool"]),
  at: z.number(),
  text: z.string(),
  ref: z.string().optional(),
}) satisfies z.ZodType<LiveBlock>;

const Post = z.object({
  path: z.string(),
  entries: z.array(z.record(z.string(), z.unknown())),
  draft: z.array(Block),
  hasGap: z.literal(true).optional(),
  isFirst: z.literal(true).optional(),
}) satisfies z.ZodType<LivePost>;

export type LivePlace = Pick<TranscriptRef, "key" | "path">;

export interface LiveTurned extends LivePlace {
  turns: ConversationTurn[];
  /** Where the conversation stands after these, for a reader that comes back. */
  cursor: string;
}

export interface LiveWritten {
  key: string;
  turns: ConversationTurn[];
}

interface Row {
  id?: string;
  seq: number;
  turns: ConversationTurn[];
}

interface Live {
  read: TurnReader;
  /** What the running turn has said so far, since its end comes in a later post. */
  closing: Closing<ConversationTurn>;
  rows: Row[];
  /** The place in line before the oldest row held. */
  from: number;
  written: ConversationTurn[];
}

const ROWS_MAX = 400;
// A place in line means nothing to the server that starts after this one.
const BOOT = Date.now().toString(36);

interface Told {
  turned: [LiveTurned];
  written: [LiveWritten];
  missed: [LivePlace];
  /** The last window with the chat open closed it. */
  left: [string];
}

const heard = new EventEmitter<Told>().setMaxListeners(0);
const lives = new Map<string, Live>();
const watchers = new Map<string, number>();
let seq = 0;

const cursor = (): string => `${BOOT}-${seq}`;

const liveOf = (key: string): Live => {
  const known = lives.get(key);
  if (known) return known;
  const live: Live = { read: createTurnReader(), closing: createClosing(), rows: [], from: seq, written: [] };
  lives.set(key, live);
  return live;
};

const KIND = { text: "narration", thinking: "thinking", tool: "acting" } as const;

const writtenOf = ({ kind, at, text, ref }: LiveBlock): ConversationTurn => ({
  role: "assistant",
  kind: KIND[kind],
  at,
  text,
  ...(kind === "tool" ? { tool: text } : {}),
  ...filled({ ref }),
});

// A post the server took and could not answer comes again, so a row it holds is passed over.
const take = (key: string, entries: LivePost["entries"]): ConversationTurn[] => {
  const live = liveOf(key);
  const turns: ConversationTurn[] = [];
  for (const entry of entries) {
    const id = Json.text(entry.uuid);
    if (id && live.rows.some((row) => row.id === id)) continue;
    const said = OwnReloads.without(key, live.read(entry));
    if (!said.length) continue;
    seq += 1;
    live.rows.push({ seq, turns: said, ...filled({ id }) });
    turns.push(...said);
  }
  for (const row of live.rows.splice(0, live.rows.length - ROWS_MAX)) live.from = row.seq;
  settle(turns, live.closing);
  return turns;
};

/** Rows went by that nobody told, so every reader goes to the transcript for them. */
const miss = (key: string, path: string): void => {
  lives.delete(key);
  heard.emit("missed", { key, path });
};

const hear = (key: string, { path, entries, draft, hasGap }: LivePost): void => {
  noteTranscript(path);
  if (hasGap) miss(key, path);
  const turns = take(key, entries);
  const live = liveOf(key);
  if (turns.length) heard.emit("turned", { key, path, turns, cursor: cursor() });
  if (!draft.length && !live.written.length) return;
  live.written = draft.map(writtenOf);
  heard.emit("written", { key, turns: live.written });
};

/** Puts a row in line that no transcript holds. */
const add = (key: string, entry: LivePost["entries"][number]): void => {
  const turns = take(key, [entry]);
  if (turns.length) heard.emit("turned", { key, path: transcriptOf(key)?.path ?? "", turns, cursor: cursor() });
};

/** The turns heard after a place in line, or nothing when some of them are no longer held. */
const after = (key: string, at: string): ConversationTurn[] | undefined => {
  const live = lives.get(key);
  const [boot, place] = at.split("-");
  const from = Number(place);
  if (boot !== BOOT || (live && from < live.from)) return undefined;
  return (live?.rows ?? []).filter((row) => row.seq > from).flatMap((row) => row.turns);
};

// Claude Code writes a row to the transcript a moment after the mod hears it, so a read of the file can end a row or two short.
const unsaved = (key: string, saved: ConversationTurn[]): ConversationTurn[] => {
  const rows = lives.get(key)?.rows ?? [];
  const read = new Set(saved.flatMap(({ row }) => row ?? []));
  const last = rows.findLastIndex(({ turns }) => turns.some(({ row }) => !!row && read.has(row)));
  const until = saved.at(-1)?.at ?? 0;
  return rows
    .slice(last + 1)
    .flatMap(({ turns }) => turns)
    .filter((turn) => last >= 0 || turn.at > until);
};

const watch = (key: string): (() => void) => {
  watchers.set(key, (watchers.get(key) ?? 0) + 1);
  return () => {
    const left = (watchers.get(key) ?? 1) - 1;
    if (left) return void watchers.set(key, left);
    watchers.delete(key);
    heard.emit("left", key);
  };
};

/** What the mod tells of each conversation as it happens, kept only as long as a reader can still be short of it. */
export const LiveTurns = {
  Post,
  add,
  after,
  cursor,
  forget: (key: string): void => void lives.delete(key),
  hear,
  heard,
  isWatched: (key: string): boolean => watchers.has(key),
  miss,
  recent: (key: string): ConversationTurn[] => {
    const live = lives.get(key);
    return live ? [...live.rows.flatMap(({ turns }) => turns), ...live.written] : [];
  },
  unsaved,
  watch,
  watched: (): string[] => [...watchers.keys()],
  written: (key: string): ConversationTurn[] => lives.get(key)?.written ?? [],
};
