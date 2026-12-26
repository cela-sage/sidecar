import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { setImmediate as breathe } from "node:timers/promises";
import { sumBy } from "es-toolkit";
import { mtimeOf, stemOf } from "../../../lib/file.ts";
import { Json } from "../../../lib/json.ts";
import { Pace } from "../../../lib/pace.ts";
import { splitLines } from "../../../lib/text.ts";
import type { PlanEstimate } from "../../../shared/types/usage.ts";
import { LIMIT_MS } from "../../../shared/utils/plan.ts";
import { keyOf, projectsHome } from "../conversation/list/paths.ts";
import { readRange } from "../conversation/list/transcripts.ts";
import { Uses } from "../conversation/worked/use.ts";

const CHUNK_BYTES = 16 * 1024 * 1024;

interface Paid {
  at: number;
  path: string;
  usd: number;
}

const offsets = new Map<string, number>();
const paid = new Map<string, Paid>();
const reading = Pace.shared();

const transcripts = (since: number): string[] =>
  readdirSync(projectsHome(), { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".jsonl"))
    .map((name) => join(projectsHome(), name))
    .filter((path) => (mtimeOf(path) ?? 0) >= since);

interface Reading {
  path: string;
  since: number;
}

// A fork copies the messages it starts from and a message's rows repeat its usage, so each counts once by its id, at its largest.
const note = (line: string, { path, since }: Reading): void => {
  const entry = Json.recordOf(line);
  const said = entry && Uses.of(entry);
  const at = Date.parse(String(entry?.timestamp));
  if (!said || !(at >= since)) return;
  const was = paid.get(said.id);
  paid.set(said.id, { at, path: was?.path ?? path, usd: Math.max(was?.usd ?? 0, said.use.usd) });
};

// The first count of a month reads every transcript of it, so the server gets to answer between one piece and the next.
const readOn = async (reading: Reading): Promise<void> => {
  const { path } = reading;
  for (;;) {
    const from = offsets.get(path) ?? 0;
    const read = readRange({ path, from, to: from + CHUNK_BYTES });
    if (!read || read.end <= from) return;
    for (const line of splitLines(read.text)) note(line, reading);
    offsets.set(path, read.end);
    await breathe();
  }
};

const monthOf = (now: Date): number => new Date(now.getFullYear(), now.getMonth()).getTime();

// A transcript is read once, so it is read from as far back as either count goes: the month, or a week that began before it.
const readAll = async (): Promise<void> => {
  const now = new Date();
  const since = Math.min(monthOf(now), now.getTime() - LIMIT_MS.seven_day);
  for (const path of transcripts(since)) await readOn({ path, since });
  for (const [id, { at }] of paid) if (at < since) paid.delete(id);
};

const paidSince = async (from: number): Promise<Paid[]> => {
  await reading("all", readAll);
  return [...paid.values()].filter(({ at }) => at >= from);
};

/** What the conversations on this Mac cost today and this month, for an account that reports no limits. */
const count = async (): Promise<PlanEstimate> => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const month = await paidSince(monthOf(now));
  return {
    month: sumBy(month, ({ usd }) => usd),
    today: sumBy(month, ({ at, usd }) => (at >= today ? usd : 0)),
  };
};

// The agents a conversation starts write in a folder named after it, beside its own transcript.
const conversationOf = (path: string): string => {
  const [, name = ""] = relative(projectsHome(), path).split(sep);
  return keyOf(stemOf(name));
};

/** What each conversation on this Mac cost from a moment on, by its key. */
const byConversation = async (from: number): Promise<Map<string, number>> => {
  const groups = Map.groupBy(await paidSince(from), ({ path }) => conversationOf(path));
  return new Map([...groups].map(([key, all]) => [key, sumBy(all, ({ usd }) => usd)]));
};

export const Spent = { byConversation, count };
