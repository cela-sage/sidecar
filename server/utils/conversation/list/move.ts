import z from "zod";
import { Documents, type DocumentGetOptions, type Kept } from "../../../db/documents.ts";
import { Streams } from "../../../db/streams.ts";
import type { Moved } from "../../../../shared/types/conversation/status.ts";

const Hold = z.object({ pid: z.number(), id: z.string(), startedAt: z.number().optional() });
const Move = z.object({ from: z.string(), to: z.string() });

export type Hold = z.infer<typeof Hold>;

export interface Trail {
  /** Where a conversation is now, by any key it had. */
  latest: (key: string) => string;
  /** The key given and every one it had before. */
  before: (key: string) => string[];
}

const HOLDS = "hold";
const STREAM = "moves";

const holding = (): Hold[] => Documents.all(HOLDS, Hold).map(({ value }) => value);

// A process reads under the id the server last followed it to, so no reader ever sees it under a key with no name yet.
const holds = (): Map<number, string> => new Map(holding().map(({ pid, id }) => [pid, id]));

const hold = (one: Hold): void => Documents.put({ kind: HOLDS, key: String(one.pid), value: one });

const release = (pid: number): void => {
  Documents.drop(HOLDS, String(pid));
};

let kept: Moved[] | undefined;

// Only this server records a move, so the stream is read once and every record joins the copy.
const recorded = (): readonly Moved[] => (kept ??= Streams.read({ stream: STREAM, schema: Move }));

const record = ({ from, to }: Moved): void => {
  Streams.append({ stream: STREAM, body: { from, to } });
  kept?.push({ from, to });
};

/** Reads moves, oldest first, which a copy of the database holds too. */
const trail = (moves: readonly Moved[]): Trail => ({
  latest: (key) => {
    let now = key;
    for (const { from, to } of moves) if (from === now) now = to;
    return now;
  },
  before: (key) => {
    const keys = [key];
    for (const { from, to } of moves.toReversed()) if (keys.includes(to) && !keys.includes(from)) keys.push(from);
    return keys;
  },
});

const follow = (): Trail["latest"] => trail(recorded()).latest;

const latest = (key: string): string => follow()(key);

const before = (key: string): string[] => trail(recorded()).before(key);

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

export const Moves = {
  Move,
  STREAM,
  before,
  follow,
  hold,
  holding,
  holds,
  keptFor,
  latest,
  left,
  record,
  release,
  trail,
};
