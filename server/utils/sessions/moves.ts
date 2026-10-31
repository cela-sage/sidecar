import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { Moved } from "../../../shared/types/session.ts";

export interface Hold {
  pid: number;
  id: string;
}

// Longer than a clear waits for its switch, so a server that died mid-move frees the process soon after.
const HOLD_MS = 90_000;

const Holding = z.array(z.object({ pid: z.number(), id: z.string(), at: z.number() }));
const Move = z.object({ from: z.string(), to: z.string() });

type Holding = z.infer<typeof Holding>;

const holdsFile = (): string => join(Sidecar.home(), "moving.json");
const movesFile = (): string => join(Sidecar.home(), "moves.jsonl");

const holding = (): Holding => {
  try {
    return Holding.parse(JSON.parse(readTextSafe(holdsFile()) ?? "[]")).filter((one) => Date.now() - one.at < HOLD_MS);
  } catch {
    return [];
  }
};

const save = (list: Holding): void => {
  mkdirSync(Sidecar.home(), { recursive: true });
  writeFileSync(holdsFile(), JSON.stringify(list));
};

// While a process switches ids, every reader keeps seeing it under the id it had, until its identity has moved.
const holds = (): Map<number, string> => new Map(holding().map(({ pid, id }) => [pid, id]));

const hold = ({ pid, id }: Hold): void =>
  save([...holding().filter((one) => one.pid !== pid), { pid, id, at: Date.now() }]);

const release = (pid: number): void => save(holding().filter((one) => one.pid !== pid));

const record = ({ from, to }: Moved): void => {
  mkdirSync(Sidecar.home(), { recursive: true });
  appendFileSync(movesFile(), `${JSON.stringify({ from, to, at: new Date().toISOString() })}\n`);
};

const latest = (key: string): string => {
  let now = key;
  for (const line of (readTextSafe(movesFile()) ?? "").split("\n")) {
    if (!line.trim()) continue;
    try {
      const move = Move.safeParse(JSON.parse(line));
      if (move.success && move.data.from === now) now = move.data.to;
    } catch {
      continue;
    }
  }
  return now;
};

export const Moves = { hold, holds, latest, record, release };
