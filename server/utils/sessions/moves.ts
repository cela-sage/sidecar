import z from "zod";
import { Documents } from "../../db/documents.ts";
import { Streams } from "../../db/streams.ts";
import type { Moved } from "../../../shared/types/session.ts";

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

const record = ({ from, to }: Moved): void => Streams.append({ stream: MOVES, body: { from, to } });

const recorded = (): Moved[] => Streams.read({ stream: MOVES, schema: Move });

const latest = (key: string): string => {
  let now = key;
  for (const { from, to } of recorded()) if (from === now) now = to;
  return now;
};

// One read of the moves for a reader that follows many keys, such as every seat at once.
const follower = (): ((key: string) => string) => {
  const moves = recorded();
  return (key) => {
    let now = key;
    for (const { from, to } of moves) if (from === now) now = to;
    return now;
  };
};

const before = (key: string): string[] => {
  const keys = [key];
  for (const { from, to } of recorded().toReversed()) if (keys.includes(to) && !keys.includes(from)) keys.push(from);
  return keys;
};

const left = (): Set<string> => {
  const keys = new Set<string>();
  for (const { from, to } of recorded()) {
    keys.add(from);
    keys.delete(to);
  }
  return keys;
};

export const Moves = { before, follower, hold, holding, holds, latest, left, record, release };
