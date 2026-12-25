import z from "zod";
import { Documents, type DocumentGetOptions, type Kept } from "../../../db/documents.ts";
import { Streams } from "../../../db/streams.ts";
import type { Moved } from "../../../../shared/types/conversation/status.ts";

const Hold = z.object({ pid: z.number(), id: z.string(), startedAt: z.number().optional() });
const Move = z.object({ from: z.string(), to: z.string() });

export type Hold = z.infer<typeof Hold>;

const HOLDS = "hold";
const MOVES = "moves";

const holding = (): Hold[] => Documents.all(HOLDS, Hold).map(({ value }) => value);

// A process reads under the id the server last followed it to, so no reader ever sees it under a key with no name yet.
const holds = (): Map<number, string> => new Map(holding().map(({ pid, id }) => [pid, id]));

const hold = (one: Hold): void => Documents.put({ kind: HOLDS, key: String(one.pid), value: one });

const release = (pid: number): void => {
  Documents.drop(HOLDS, String(pid));
};

let kept: Moved[] | undefined;

// Only this server records a move, so the stream is read once and every record joins the copy.
const recorded = (): readonly Moved[] => (kept ??= Streams.read({ stream: MOVES, schema: Move }));

const record = ({ from, to }: Moved): void => {
  Streams.append({ stream: MOVES, body: { from, to } });
  kept?.push({ from, to });
};

const follow = (): ((key: string) => string) => {
  const moves = recorded();
  return (key) => {
    let now = key;
    for (const { from, to } of moves) if (from === now) now = to;
    return now;
  };
};

const latest = (key: string): string => follow()(key);

const before = (key: string): string[] => {
  const keys = [key];
  for (const { from, to } of recorded().toReversed()) if (keys.includes(to) && !keys.includes(from)) keys.push(from);
  return keys;
};

/** What `kind` keeps for a conversation, under whichever of its keys it was put. */
const keptFor = <T>({ key, kind, schema }: DocumentGetOptions<T>): Kept<T> | undefined => {
  const now = latest(key);
  return Documents.all(kind, schema).find((one) => latest(one.key) === now);
};

const left = (): Set<string> => {
  const keys = new Set<string>();
  for (const { from, to } of recorded()) {
    keys.add(from);
    keys.delete(to);
  }
  return keys;
};

export const Moves = { before, follow, hold, holding, holds, keptFor, latest, left, record, release };
