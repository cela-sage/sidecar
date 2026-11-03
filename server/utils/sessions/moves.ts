import { appendFileSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { Moved } from "../../../shared/types/session.ts";

const Holding = z.array(z.object({ pid: z.number(), id: z.string(), startedAt: z.number().optional() }));
const Move = z.object({ from: z.string(), to: z.string() });

type Holding = z.infer<typeof Holding>;
export type Hold = Holding[number];

const holdsFile = (): string => join(Sidecar.home(), "moving.json");
const movesFile = (): string => join(Sidecar.home(), "moves.jsonl");

const holding = (): Holding => {
  try {
    return Holding.parse(JSON.parse(readTextSafe(holdsFile()) ?? "[]"));
  } catch {
    return [];
  }
};

const save = (list: Holding): void => {
  mkdirSync(Sidecar.home(), { recursive: true });
  writeFileSync(`${holdsFile()}.tmp`, JSON.stringify(list));
  renameSync(`${holdsFile()}.tmp`, holdsFile());
};

// A process reads under the id the server last followed it to, so no reader ever sees it under a key with no name yet.
const holds = (): Map<number, string> => new Map(holding().map(({ pid, id }) => [pid, id]));

const hold = (one: Hold): void => save([...holding().filter(({ pid }) => pid !== one.pid), one]);

const release = (pid: number): void => save(holding().filter((one) => one.pid !== pid));

const record = ({ from, to }: Moved): void => {
  mkdirSync(Sidecar.home(), { recursive: true });
  appendFileSync(movesFile(), `${JSON.stringify({ from, to, at: new Date().toISOString() })}\n`);
};

const recorded = (): Moved[] =>
  (readTextSafe(movesFile()) ?? "").split("\n").flatMap((line) => {
    if (!line.trim()) return [];
    try {
      const move = Move.safeParse(JSON.parse(line));
      return move.success ? [move.data] : [];
    } catch {
      return [];
    }
  });

const latest = (key: string): string => {
  let now = key;
  for (const { from, to } of recorded()) if (from === now) now = to;
  return now;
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

export const Moves = { before, hold, holding, holds, latest, left, record, release };
