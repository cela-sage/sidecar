import { createHash } from "node:crypto";
import { and, count, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db, sqlite } from "../../db/index.ts";
import { searchDocs } from "../../db/schema.ts";
import z from "zod";
import { readRows } from "./rows.ts";
import { Vectors } from "./vectors.ts";
import { filled } from "../../../shared/utils/filled.ts";

const DocKind = ["agent", "channel", "choice", "decision", "post", "dm"] as const;
export type DocKind = (typeof DocKind)[number];

export interface SearchDoc {
  id: string;
  kind: DocKind;
  slug?: string;
  root?: string;
  by?: string;
  who?: string;
  to?: string;
  whom?: string;
  at?: string;
  title: string;
  names: string;
  body: string;
}

export type Scope = { kind: "agent" | "channel" | "choice" } | { kind: "decision" | "post"; slug: string };

export interface Unread {
  row: number;
  text: string;
}

const UnreadRow = z.object({
  row: z.number(),
  kind: z.enum(DocKind),
  title: z.string(),
  names: z.string(),
  body: z.string(),
});
type UnreadRow = z.infer<typeof UnreadRow>;

const EMBED_CHARS = 2000;

const digestOf = (doc: SearchDoc): string => createHash("sha1").update(JSON.stringify(doc)).digest("hex");

const whereOf = (scope: Scope): SQL | undefined =>
  and(eq(searchDocs.kind, scope.kind), "slug" in scope ? eq(searchDocs.slug, scope.slug) : undefined);

const remove = (row: number): void => {
  db().delete(searchDocs).where(eq(searchDocs.row, row)).run();
  sqlite().prepare("DELETE FROM search_fts WHERE rowid = ?").run(row);
  Vectors.remove(row);
};

const add = (doc: SearchDoc, slugs?: string[]): void => {
  const { title, names, body, ...kept } = doc;
  const [saved] = db()
    .insert(searchDocs)
    .values({ ...kept, ...filled({ slugs }), digest: digestOf(doc) })
    .returning({ row: searchDocs.row })
    .all();
  if (!saved) throw new Error(`search doc ${doc.id} was not saved`);
  sqlite()
    .prepare("INSERT INTO search_fts(rowid, title, names, body) VALUES (?, ?, ?, ?)")
    .run(saved.row, title, names, body);
};

const reconcile = (scope: Scope, docs: SearchDoc[]): number => {
  const have = new Map(
    db()
      .select({ id: searchDocs.id, row: searchDocs.row, digest: searchDocs.digest })
      .from(searchDocs)
      .where(whereOf(scope))
      .all()
      .map((one) => [one.id, one]),
  );
  const wanted = new Set(docs.map((one) => one.id));
  const gone = [...have.values()].filter((one) => !wanted.has(one.id));
  const fresh = docs.filter((one) => have.get(one.id)?.digest !== digestOf(one));
  if (!gone.length && !fresh.length) return 0;
  db().transaction(() => {
    for (const { row } of gone) remove(row);
    for (const one of fresh) {
      const old = have.get(one.id);
      if (old) remove(old.row);
      add(one);
    }
  });
  return gone.length + fresh.length;
};

const setSlugs = (row: number, slugs: string[]): void => {
  db().update(searchDocs).set({ slugs }).where(eq(searchDocs.row, row)).run();
};

const reconcileDms = (slug: string, messages: SearchDoc[]): number => {
  const columns = { id: searchDocs.id, row: searchDocs.row, slugs: searchDocs.slugs };
  const held = db()
    .select(columns)
    .from(searchDocs)
    .where(
      and(eq(searchDocs.kind, "dm"), sql`EXISTS (SELECT 1 FROM json_each(${searchDocs.slugs}) WHERE value = ${slug})`),
    )
    .all();
  const heldIds = new Set(held.map((one) => one.id));
  const wanted = new Set(messages.map((one) => one.id));
  const gone = held.filter((one) => !wanted.has(one.id));
  const fresh = messages.filter((one) => !heldIds.has(one.id));
  if (!gone.length && !fresh.length) return 0;
  const known = new Map(
    fresh.length
      ? db()
          .select(columns)
          .from(searchDocs)
          .where(
            inArray(
              searchDocs.id,
              fresh.map((one) => one.id),
            ),
          )
          .all()
          .map((one) => [one.id, one])
      : [],
  );
  db().transaction(() => {
    for (const { row, slugs } of gone) {
      const left = (slugs ?? []).filter((one) => one !== slug);
      if (left.length) setSlugs(row, left);
      else remove(row);
    }
    for (const one of fresh) {
      const there = known.get(one.id);
      if (there) setSlugs(there.row, [...(there.slugs ?? []), slug].sort());
      else add(one, [slug]);
    }
  });
  return gone.length + fresh.length;
};

const clear = (): void => {
  db().delete(searchDocs).run();
  sqlite().exec("DELETE FROM search_fts");
};

const size = (): number => db().select({ all: count() }).from(searchDocs).get()?.all ?? 0;

const TEXT_OF: Record<DocKind, (doc: UnreadRow) => string> = {
  agent: ({ names, title }) => `${names} ${title}`,
  channel: ({ title, body }) => `${title} ${body}`,
  choice: ({ title, body }) => `${title} ${body}`,
  decision: ({ names, title, body }) => `${names} ${title} ${body}`,
  post: ({ body }) => body,
  dm: ({ body }) => body,
};

const unread = (limit: number): Unread[] => {
  const rows = readRows({
    query: "unread",
    sql: `SELECT d.row, d.kind, f.title, f.names, f.body
       FROM search_docs d JOIN search_fts f ON f.rowid = d.row
       WHERE d.row NOT IN (SELECT rowid FROM search_vectors)
       ORDER BY d.row DESC LIMIT ?`,
    params: [limit],
    schema: UnreadRow,
  });
  return rows.map((one) => ({ row: one.row, text: TEXT_OF[one.kind](one).slice(0, EMBED_CHARS) }));
};

export const SearchStore = { clear, reconcile, reconcileDms, size, unread };
