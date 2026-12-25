import { orderBy, union } from "es-toolkit";
import type {
  AgentResult,
  ChannelResult,
  DmResult,
  SearchAnswer,
  SearchSegment,
  ThreadResult,
} from "../../../shared/types/search.ts";
import { filled } from "../../../shared/utils/filled.ts";
import z from "zod";
import { sqlite } from "../../db/index.ts";
import type { DocKind } from "./store.ts";
import { rowsOf, type Near } from "./vectors.ts";

export interface Narrowed {
  in?: string;
  from?: string;
}

export interface Parsed {
  text: string;
  terms: string[];
  isOpen: boolean;
  narrowed: Narrowed;
}

export interface Worded {
  row: number;
  title: string;
  body: string;
  isWeak?: boolean;
}

interface Fused {
  row: number;
  score: number;
  worded?: Worded;
}

const Base = { row: z.number(), id: z.string(), title: z.string(), head: z.string() };
const Said = { by: z.string(), who: z.string(), at: z.string() };
const Row = z.discriminatedUnion("kind", [
  z.object({ ...Base, kind: z.literal("agent"), by: z.string(), who: z.string() }),
  z.object({ ...Base, kind: z.literal("channel"), slug: z.string() }),
  z.object({
    ...Base,
    ...Said,
    kind: z.literal("post"),
    slug: z.string(),
    root: z
      .string()
      .nullish()
      .transform((root) => root ?? undefined),
  }),
  z.object({ ...Base, ...Said, kind: z.literal("dm"), slugs: z.string(), to: z.string(), whom: z.string() }),
]) satisfies z.ZodType<{ kind: DocKind }>;
type Row = z.infer<typeof Row>;
type AgentRow = Extract<Row, { kind: "agent" }>;
type SaidRow = Extract<Row, { kind: "post" | "dm" }>;

const WordedRow = z.object({ row: z.number(), title: z.string(), body: z.string() });
const RowNumber = z.object({ row: z.number() });
const RootReplies = z.object({ root: z.string(), replies: z.number() });
const AgentKey = z.object({ by: z.string() });

interface Named {
  row: AgentRow;
  score: number;
  marks?: Worded;
}

interface Heard {
  row: SaidRow;
  score: number;
  marks?: Worded;
}

interface Authored extends Heard {
  posts: number;
}

export interface MergeInput {
  worded: Worded[];
  near: Near[];
  floor: number;
}

export type Groups = Pick<SearchAnswer, "agents" | "channels" | "threads">;

const Slugs = z.array(z.string());
const YOU = "YOU";
const HIT_OPEN = "\u0001";
const SearchQueryLimits = { minWhole: 3 };
const PER_KIND = 30;
const WORD_HITS = 120;
const RRF_K = 60;
const WEAK_WEIGHT = 0.35;
const MAX_TERMS = 8;
const STOP = new Set(
  "a about an and are as at be been but by can did do does for from had has have how i if in into is it its me my no not of on or our so than that the their them then there these they this to was we were what when where which who why will with would you your".split(
    " ",
  ),
);

const parse = (q: string): Parsed => {
  const narrowed: Narrowed = {};
  const text = q
    .replace(/(^|\s)(in|from):[#@]?(\S+)/gi, (_, lead: string, key: string, value: string) => {
      narrowed[key.toLowerCase() === "in" ? "in" : "from"] = value;
      return lead;
    })
    .replace(/(^|\s)(in|from):(?=\s|$)/gi, "$1");
  const terms = text
    .split(/\s+/)
    .filter((one) => /[\p{L}\p{N}]/u.test(one))
    .slice(0, MAX_TERMS);
  return { text: text.trim(), terms, isOpen: !/\s$/.test(text), narrowed };
};

const quoted = (term: string): string => `"${term.replaceAll('"', '""')}"`;

const allOf = ({ terms }: Parsed): string => terms.map(quoted).join(" ");

const prefixedOf = ({ terms }: Parsed): string =>
  terms.map((one, i) => `${quoted(one)}${i === terms.length - 1 ? "*" : ""}`).join(" ");

const typedOf = ({ terms }: Parsed): string =>
  (terms.at(-1)?.toLowerCase() ?? "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .at(-1) ?? "";

const startsLikeTyped = (one: Worded, typed: string): boolean =>
  [one.title, one.body].some((marked) =>
    segments(marked).some(({ text, hit }) => hit && text.toLowerCase().startsWith(typed)),
  );

const anyTwoOf = ({ terms }: Parsed): string | undefined => {
  const kept = terms.filter((one) => !STOP.has(one.toLowerCase()));
  if (kept.length < 2) return undefined;
  const pairs = kept.flatMap((a, i) => kept.slice(i + 1).map((b) => `(${quoted(a)} ${quoted(b)})`));
  return pairs.join(" OR ");
};

const filterOf = ({ in: slug, from }: Narrowed): { sql: string; params: string[] } => {
  if (!slug && !from) return { sql: "", params: [] };
  const parts = ["d.kind IN ('post', 'dm')"];
  const params: string[] = [];
  if (slug) {
    parts.push("(d.slug = ? OR EXISTS (SELECT 1 FROM json_each(d.slugs) WHERE value = ?))");
    params.push(slug, slug);
  }
  if (from) {
    parts.push("lower(d.who) = lower(?)");
    params.push(from);
  }
  return { sql: `AND ${parts.join(" AND ")}`, params };
};

const hits = (expression: string, { sql, params }: ReturnType<typeof filterOf>): Worded[] => {
  const rows = sqlite()
    .prepare(
      `SELECT d.row,
         snippet(search_fts, 0, char(1), char(2), '…', 24) AS title,
         snippet(search_fts, 2, char(1), char(2), '…', 40) AS body
       FROM search_fts JOIN search_docs d ON d.row = search_fts.rowid
       WHERE search_fts MATCH ? ${sql}
       ORDER BY bm25(search_fts, 6, 4, 1) LIMIT ?`,
    )
    .all(expression, ...params, WORD_HITS);
  return rowsOf({ query: "word hit", rows, schema: WordedRow });
};

// The stemmer turns a prefix like kerning into kern*, which finds kernel, so a prefix hit counts only if the word starts as typed.
const worded = (parsed: Parsed): Worded[] => {
  if (!parsed.terms.length) return [];
  const filter = filterOf(parsed.narrowed);
  const whole = parsed.text.length >= SearchQueryLimits.minWhole ? hits(allOf(parsed), filter) : [];
  const typed = typedOf(parsed);
  const prefixed = parsed.isOpen ? hits(prefixedOf(parsed), filter).filter((one) => startsLikeTyped(one, typed)) : [];
  const twos = anyTwoOf(parsed);
  const paired = twos ? hits(twos, filter).map((one) => ({ ...one, isWeak: true })) : [];
  const seen = new Set<number>();
  return [...whole, ...prefixed, ...paired].filter((one) => !seen.has(one.row) && !!seen.add(one.row));
};

const amongOf = (narrowed: Narrowed): number[] | undefined => {
  const { sql, params } = filterOf(narrowed);
  if (!sql) return undefined;
  const rows = sqlite()
    .prepare(`SELECT d.row FROM search_docs d WHERE 1 ${sql}`)
    .all(...params);
  return rowsOf({ query: "among", rows, schema: RowNumber }).map((one) => one.row);
};

export interface QueryAddOptions {
  row: number;
  rank: number;
  weight: number;
  worded?: Worded;
}

const fuse = ({ worded: words, near, floor }: MergeInput): Fused[] => {
  const scored = new Map<number, Fused>();
  const add = ({ row, rank, weight, worded }: QueryAddOptions): void => {
    const one = scored.get(row) ?? { row, score: 0 };
    one.score += weight / (RRF_K + rank + 1);
    if (worded) one.worded = worded;
    scored.set(row, one);
  };
  for (const [rank, one] of words.entries())
    add({ row: one.row, rank, weight: one.isWeak ? WEAK_WEIGHT : 1, worded: one });
  for (const [rank, one] of near.filter((each) => each.distance <= floor).entries())
    add({ row: one.row, rank, weight: 1 });
  return orderBy([...scored.values()], ["score"], ["desc"]);
};

const readRows = (rows: number[]): Map<number, Row> => {
  const found = sqlite()
    .prepare(
      `SELECT d.row, d.id, d.kind, d.slug, d.slugs, d.root, d.by, d.who, d."to", d.whom, d.at, f.title, substr(f.body, 1, 280) AS head
       FROM search_docs d JOIN search_fts f ON f.rowid = d.row
       WHERE d.row IN (SELECT value FROM json_each(?))`,
    )
    .all(JSON.stringify(rows));
  return new Map(rowsOf({ query: "search doc", rows: found, schema: Row }).map((one) => [one.row, one]));
};

const repliesOf = (roots: string[]): Map<string, number> => {
  const found = sqlite()
    .prepare(
      `SELECT root, count(*) AS replies FROM search_docs
       WHERE kind = 'post' AND root IN (SELECT value FROM json_each(?)) GROUP BY root`,
    )
    .all(JSON.stringify(roots));
  return new Map(rowsOf({ query: "replies", rows: found, schema: RootReplies }).map((one) => [one.root, one.replies]));
};

const segments = (marked: string): SearchSegment[] =>
  marked.split(/[\u0001\u0002]/).flatMap((text, i) => (text ? [i % 2 ? { text, hit: true as const } : { text }] : []));

const postOf = (id: string): string => id.slice(id.lastIndexOf(":") + 1);

const SHAPE = {
  agent: ({ by, who, title }: AgentRow, marks?: Worded): AgentResult => ({
    kind: "agent",
    key: by,
    name: who,
    line: segments(marks?.title || title),
  }),
  channel: ({ slug, title }: Extract<Row, { kind: "channel" }>): ChannelResult => ({
    kind: "channel",
    slug,
    title: title.slice(slug.length + 1),
  }),
  dm: ({ id, slugs, by, who, to, whom, at, head }: Extract<Row, { kind: "dm" }>, marks?: Worded): DmResult => ({
    kind: "dm",
    id,
    slugs: Slugs.parse(JSON.parse(slugs)),
    by,
    who,
    to,
    whom,
    at,
    line: segments(marks?.body || head),
    byMeaning: !marks,
  }),
};

// A hit only on the author's name says who they are, not what they know, so it does not count towards Who knows.
const isAbout = ({ by }: SaidRow, marks?: Worded): boolean => by !== YOU && (!marks || marks.body.includes(HIT_OPEN));

// Hits arrive best first, so only the first few score: one strong post beats forty passing mentions.
const addAuthored = (authored: Map<string, Authored>, { row, score, marks }: Heard): void => {
  const BEST_HITS = 2;
  const one = authored.get(row.by) ?? { row, score: 0, posts: 0, ...filled({ marks }) };
  if (one.posts < BEST_HITS) one.score += score;
  one.posts += 1;
  authored.set(row.by, one);
};

const liveAgents = (keys: string[]): Set<string> => {
  const found = sqlite()
    .prepare(`SELECT by FROM search_docs WHERE kind = 'agent' AND by IN (SELECT value FROM json_each(?))`)
    .all(JSON.stringify(keys));
  return new Set(rowsOf({ query: "live agent", rows: found, schema: AgentKey }).map((one) => one.by));
};

const slugOf = (row: SaidRow): string => (row.kind === "dm" ? (Slugs.parse(JSON.parse(row.slugs))[0] ?? "") : row.slug);

const agentsOf = (named: Map<string, Named>, authored: Map<string, Authored>): Groups["agents"] => {
  const live = liveAgents([...authored.keys()]);
  const knows = new Map([...authored].filter(([key]) => live.has(key)));
  const found = union([...named.keys()], [...knows.keys()]).map((key) => {
    const name = named.get(key);
    const know = knows.get(key);
    return { key, name, know, isNamed: !!name?.marks, score: (name?.score ?? 0) + (know?.score ?? 0) };
  });
  const ranked = orderBy(found, ["isNamed", "score"], ["desc", "desc"]);
  const rows = ranked.slice(0, PER_KIND).flatMap(({ key, name, know }): AgentResult[] => {
    if (!know) return name ? [SHAPE.agent(name.row, name.marks)] : [];
    return [
      {
        kind: "agent",
        key,
        name: (name?.row ?? know.row).who,
        line: segments(know.marks?.body || know.row.head),
        knows: { posts: know.posts, slug: slugOf(know.row) },
      },
    ];
  });
  return { total: ranked.length, rows };
};

// A channel is a name, so only a word hit lists one, and meaning finds threads and what an agent knows.
const merge = (input: MergeInput): Groups => {
  const fused = fuse(input);
  const rows = readRows(fused.map((one) => one.row));
  const groups: Groups = {
    agents: { total: 0, rows: [] },
    channels: { total: 0, rows: [] },
    threads: { total: 0, rows: [] },
  };
  const taken = new Set<string>();
  const threads: { row: SaidRow; marks?: Worded }[] = [];
  const named = new Map<string, Named>();
  const authored = new Map<string, Authored>();
  for (const { row: at, score, worded: marks } of fused) {
    const row = rows.get(at);
    if (!row) continue;
    if (row.kind === "agent") {
      named.set(row.by, { score, row, ...filled({ marks }) });
    } else if (row.kind === "channel") {
      if (!marks) continue;
      groups.channels.total += 1;
      if (groups.channels.rows.length < PER_KIND) groups.channels.rows.push(SHAPE.channel(row));
    } else {
      if (isAbout(row, marks)) addAuthored(authored, { row, score, ...filled({ marks }) });
      const thread = row.kind === "dm" ? row.id : `${row.slug}:${row.root ?? postOf(row.id)}`;
      if (taken.has(thread)) continue;
      taken.add(thread);
      threads.push({ row, ...filled({ marks }) });
    }
  }
  groups.agents = agentsOf(named, authored);
  groups.threads.total = threads.length;
  const shown = threads.slice(0, PER_KIND);
  const replies = repliesOf(shown.flatMap(({ row }) => (row.kind === "post" ? [row.root ?? postOf(row.id)] : [])));
  groups.threads.rows = shown.map(({ row, marks }): ThreadResult | DmResult => {
    if (row.kind === "dm") return SHAPE.dm(row, marks);
    const post = postOf(row.id);
    const root = row.root ?? post;
    return {
      kind: "thread",
      id: row.id,
      slug: row.slug,
      post,
      root,
      by: row.by,
      who: row.who,
      at: row.at,
      line: segments(marks?.body || row.head),
      byMeaning: !marks,
      inReply: !!row.root,
      replies: replies.get(root) ?? 0,
    };
  });
  return groups;
};

export const SearchQuery = { amongOf, merge, parse, worded };
