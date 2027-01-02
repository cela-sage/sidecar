import { basename } from "node:path";
import z from "zod";
import type { CodeSaid, CodeSaidAsk } from "../../../../shared/types/code.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Documents } from "../../../db/documents.ts";
import * as Events from "../../../db/events.ts";
import { Faces } from "../../conversation/list/avatar.ts";
import { Moves } from "../../conversation/list/move.ts";
import { GitPlace } from "../../git/place.ts";
import { Seating } from "../../team/seating.ts";
import type { CodeQuote } from "./check.ts";
import { QuoteLines } from "./lines.ts";

interface Saying {
  by: string;
  pieces: CodeQuote[];
  text: string;
  turn?: string;
}

const KIND = "code-said";
const MOST = 50;

const Kept = z.object({
  at: z.string(),
  by: z.string(),
  code: z.string(),
  text: z.string(),
  turn: z.string().optional(),
});
type Kept = z.infer<typeof Kept>;

// Every checkout of a repo shares its git folder, so what is said in a worktree is found in the user's own folder too.
const keyOf = (common: string, path: string): string => `${common}:${path}`;

const read = (key: string): Kept[] => Documents.get({ key, kind: KIND, schema: z.array(Kept) }) ?? [];

/** Remembers what an agent said about each piece, by the file it is in. */
const keep = async ({ by, pieces, text, turn }: Saying): Promise<void> => {
  const at = new Date().toISOString();
  for (const { code, path } of pieces) {
    const place = await GitPlace.at(path);
    if (!place) continue;
    const key = keyOf(place.common, `${place.prefix}${basename(path)}`);
    const value = [...read(key), { at, by, code, text, ...filled({ turn }) }].slice(-MOST);
    Documents.put({ key, kind: KIND, value });
  }
  Events.publish({ data: { key: by }, topic: "code.said" });
};

/** The latest thing said about each place in a text. What is said about lines the text no longer holds is left out. */
const on = async ({ path, rows, text, tree }: CodeSaidAsk): Promise<CodeSaid[]> => {
  const place = await GitPlace.at(tree);
  const kept = place ? read(keyOf(place.common, path)) : [];
  if (!kept.length) return [];
  const [faces, latest, seats] = [Faces.all(), Moves.follow(), Seating.all()];
  const said = new Map<number, CodeSaid>();
  for (const { at, by, code, text: words, turn } of kept.toReversed()) {
    const key = latest(by);
    const face = faces.get(key);
    const [from] = QuoteLines.startsOf(text, code);
    if (!face || !from) continue;
    const to = from + QuoteLines.countOf(code) - 1;
    const isAsked = !rows || rows.some(([first, last]) => from <= last && to >= first);
    if (!isAsked || said.has(to)) continue;
    const agent = { face, key, ...filled({ role: seats.get(key)?.role }) };
    said.set(to, { agent, at, from, text: words, to, ...filled({ turn }) });
  }
  return [...said.values()].toSorted((one, other) => one.to - other.to);
};

export const QuoteBook = { keep, on };
