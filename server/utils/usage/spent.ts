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
import { ReadOn, type Place } from "../conversation/row/read-on.ts";
import { Uses } from "../conversation/worked/use.ts";

const places = new Map<string, Place>();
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

const readOn = async (path: string, since: number): Promise<void> => {
  const known = places.get(path);
  let from = known ? ReadOn.resume(path, known).offset : 0;
  for (let piece = ReadOn.pieceAt({ path, from }); piece; piece = ReadOn.pieceAt({ path, from })) {
    for (const line of splitLines(piece.text)) note(line, since);
    from = piece.end;
    await breathe();
  }
  places.set(path, ReadOn.placeAt(path, from));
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

export const Spent = { count: (): Promise<PlanEstimate> => counting("all", count) };
