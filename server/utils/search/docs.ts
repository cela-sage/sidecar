import z from "zod";
import { Json } from "../../../lib/json.ts";
import { readRows } from "./rows.ts";
import type { DocKind } from "./store.ts";

const Base = { row: z.number(), id: z.string(), title: z.string(), head: z.string() };
const Said = { by: z.string(), who: z.string(), at: z.string() };
const Slugs = z.string().transform(Json.of).pipe(z.array(z.string()));

const Doc = z.discriminatedUnion("kind", [
  z.object({ ...Base, kind: z.literal("agent"), by: z.string(), who: z.string() }),
  z.object({ ...Base, kind: z.literal("channel"), slug: z.string() }),
  z.object({ ...Base, ...Said, kind: z.literal("choice") }),
  z.object({ ...Base, kind: z.literal("decision"), slug: z.string(), who: z.string(), at: z.string() }),
  z.object({ ...Base, ...Said, kind: z.literal("post"), slug: z.string(), root: z.string().nullish() }),
  z.object({ ...Base, ...Said, kind: z.literal("dm"), slugs: Slugs, to: z.string(), whom: z.string() }),
]) satisfies z.ZodType<{ kind: DocKind }>;

export type Doc = z.infer<typeof Doc>;
export type DocOf<K extends DocKind> = Extract<Doc, { kind: K }>;

const RootReplies = z.object({ root: z.string(), replies: z.number() });
const AgentKey = z.object({ by: z.string() });

const read = (rows: number[]): Map<number, Doc> => {
  const found = readRows({
    query: "search doc",
    sql: `SELECT d.row, d.id, d.kind, d.slug, d.slugs, d.root, d.by, d.who, d."to", d.whom, d.at, f.title, substr(f.body, 1, 280) AS head
       FROM search_docs d JOIN search_fts f ON f.rowid = d.row
       WHERE d.row IN (SELECT value FROM json_each(?))`,
    params: [JSON.stringify(rows)],
    schema: Doc,
  });
  return new Map(found.map((one) => [one.row, one]));
};

const repliesTo = (roots: string[]): Map<string, number> => {
  const found = readRows({
    query: "replies",
    sql: `SELECT root, count(*) AS replies FROM search_docs
       WHERE kind = 'post' AND root IN (SELECT value FROM json_each(?)) GROUP BY root`,
    params: [JSON.stringify(roots)],
    schema: RootReplies,
  });
  return new Map(found.map((one) => [one.root, one.replies]));
};

const agentsAmong = (keys: string[]): Set<string> => {
  const found = readRows({
    query: "live agent",
    sql: `SELECT by FROM search_docs WHERE kind = 'agent' AND by IN (SELECT value FROM json_each(?))`,
    params: [JSON.stringify(keys)],
    schema: AgentKey,
  });
  return new Set(found.map((one) => one.by));
};

export const SearchDocs = { agentsAmong, read, repliesTo };
