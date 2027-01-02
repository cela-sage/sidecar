import { uniqBy } from "es-toolkit";
import z from "zod";
import type { SearchSegment } from "../../../shared/types/search.ts";
import { readRows } from "./rows.ts";
import { SearchTerms, type Narrowed, type Terms } from "./terms.ts";

const MarkedRow = z.object({ row: z.number(), title: z.string(), body: z.string() });
const RowNumber = z.object({ row: z.number() });

export interface Marked extends z.infer<typeof MarkedRow> {
  isWeak?: boolean;
}

interface Filter {
  sql: string;
  params: string[];
}

const HIT_OPEN = "\u0001";
const MAX_HITS = 120;
const MIN_WHOLE = 3;

const segments = (marked: string): SearchSegment[] =>
  marked.split(/[\u0001\u0002]/).flatMap((text, i) => (text ? [i % 2 ? { text, hit: true as const } : { text }] : []));

const isHit = (marked: string): boolean => marked.includes(HIT_OPEN);

const filterOf = ({ in: slug, from }: Narrowed): Filter => {
  if (!slug && !from) return { sql: "", params: [] };
  const kept = [
    "AND d.kind IN ('choice', 'decision', 'post', 'dm')",
    ...(slug ? ["AND (d.slug = ? OR EXISTS (SELECT 1 FROM json_each(d.slugs) WHERE value = ?))"] : []),
    ...(from ? ["AND lower(d.who) = lower(?)"] : []),
  ];
  return { sql: kept.join(" "), params: [...(slug ? [slug, slug] : []), ...(from ? [from] : [])] };
};

const hits = (expression: string, { sql, params }: Filter): Marked[] =>
  readRows({
    query: "word hit",
    sql: `SELECT d.row,
         snippet(search_fts, 0, char(1), char(2), '…', 24) AS title,
         CASE WHEN d.kind IN ('choice', 'decision') THEN highlight(search_fts, 2, char(1), char(2))
           ELSE snippet(search_fts, 2, char(1), char(2), '…', 40) END AS body
       FROM search_fts JOIN search_docs d ON d.row = search_fts.rowid
       WHERE search_fts MATCH ? ${sql}
       ORDER BY bm25(search_fts, 6, 4, 1) LIMIT ?`,
    params: [expression, ...params, MAX_HITS],
    schema: MarkedRow,
  });

const startsAsTyped = ({ title, body }: Marked, typed: string): boolean =>
  [title, body].flatMap(segments).some(({ text, hit }) => hit && text.toLowerCase().startsWith(typed));

// The stemmer turns a prefix like kerning into kern*, which finds kernel, so a prefix hit counts only if the word starts as typed.
const find = (terms: Terms): Marked[] => {
  if (!terms.words.length) return [];
  const filter = filterOf(terms.narrowed);
  const typed = SearchTerms.typedOf(terms);
  const pairs = SearchTerms.pairsOf(terms);
  const whole = terms.text.length >= MIN_WHOLE ? hits(SearchTerms.allOf(terms), filter) : [];
  const open = terms.isOpen ? hits(SearchTerms.openOf(terms), filter).filter((one) => startsAsTyped(one, typed)) : [];
  const paired = pairs ? hits(pairs, filter).map((one) => ({ ...one, isWeak: true })) : [];
  return uniqBy([...whole, ...open, ...paired], ({ row }) => row);
};

const among = (narrowed: Narrowed): number[] | undefined => {
  const { sql, params } = filterOf(narrowed);
  if (!sql) return undefined;
  const ask = { query: "among", sql: `SELECT d.row FROM search_docs d WHERE 1 ${sql}`, params, schema: RowNumber };
  return readRows(ask).map((one) => one.row);
};

const decisions = (narrowed: Narrowed): number[] => {
  const { sql, params } = filterOf(narrowed);
  const all = `SELECT d.row FROM search_docs d WHERE d.kind IN ('choice', 'decision') ${sql}`;
  return readRows({ query: "decision rows", sql: all, params, schema: RowNumber }).map((one) => one.row);
};

export const SearchWords = { among, decisions, find, isHit, segments };
