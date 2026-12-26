import { readdirSync } from "node:fs";
import { join } from "node:path";
import { setImmediate as breathe } from "node:timers/promises";
import { sumBy } from "es-toolkit";
import { mtimeOf } from "../../../lib/file.ts";
import { Json } from "../../../lib/json.ts";
import { Pace } from "../../../lib/pace.ts";
import { splitLines } from "../../../lib/text.ts";
import type { PlanEstimate } from "../../../shared/types/usage.ts";
import { projectsHome } from "../conversation/list/paths.ts";
import { readRange } from "../conversation/list/transcripts.ts";
import { Uses } from "../conversation/worked/use.ts";

const CHUNK_BYTES = 16 * 1024 * 1024;

const offsets = new Map<string, number>();
const paid = new Map<string, { at: number; usd: number }>();
const counting = Pace.shared<PlanEstimate>();

const transcripts = (since: number): string[] =>
  readdirSync(projectsHome(), { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".jsonl"))
    .map((name) => join(projectsHome(), name))
    .filter((path) => (mtimeOf(path) ?? 0) >= since);

// A fork copies the messages it starts from and a message's rows repeat its usage, so each counts once by its id, at its largest.
const note = (line: string, since: number): void => {
  const entry = Json.recordOf(line);
  const said = entry && Uses.of(entry);
  const at = Date.parse(String(entry?.timestamp));
  if (!said || !(at >= since)) return;
  paid.set(said.id, { at, usd: Math.max(paid.get(said.id)?.usd ?? 0, said.use.usd) });
};

// The first count of a month reads every transcript of it, so the server gets to answer between one piece and the next.
const readOn = async (path: string, since: number): Promise<void> => {
  for (;;) {
    const from = offsets.get(path) ?? 0;
    const read = readRange({ path, from, to: from + CHUNK_BYTES });
    if (!read || read.end <= from) return;
    for (const line of splitLines(read.text)) note(line, since);
    offsets.set(path, read.end);
    await breathe();
  }
};

const count = async (): Promise<PlanEstimate> => {
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  for (const path of transcripts(month)) await readOn(path, month);
  for (const [id, { at }] of paid) if (at < month) paid.delete(id);
  const since = (from: number): number => sumBy([...paid.values()], ({ at, usd }) => (at >= from ? usd : 0));
  return { month: since(month), today: since(today) };
};

/** What the conversations on this Mac cost today and this month, for an account that reports no limits. */
export const Spent = { count: (): Promise<PlanEstimate> => counting("all", count) };
