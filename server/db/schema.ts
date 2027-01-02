import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { AskState, AskType, type Ask } from "../../shared/types/asks.ts";
import { packedMarks, packedReplies } from "./packed.ts";

export const events = sqliteTable(
  "events",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    topic: text().notNull(),
    key: text(),
    at: text().notNull(),
    data: text({ mode: "json" }).notNull(),
  },
  (table) => [index("events_topic_key").on(table.topic, table.key)],
);

export const documents = sqliteTable(
  "documents",
  {
    kind: text().notNull(),
    key: text().notNull(),
    at: integer().notNull(),
    value: text({ mode: "json" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.kind, table.key] })],
);

export const searchDocs = sqliteTable(
  "search_docs",
  {
    row: integer().primaryKey({ autoIncrement: true }),
    id: text().notNull().unique(),
    kind: text({ enum: ["agent", "channel", "choice", "decision", "post", "dm"] }).notNull(),
    slug: text(),
    slugs: text({ mode: "json" }).$type<string[]>(),
    root: text(),
    by: text(),
    who: text(),
    to: text(),
    whom: text(),
    at: text(),
    digest: text().notNull(),
  },
  (table) => [index("search_docs_kind_slug").on(table.kind, table.slug), index("search_docs_root").on(table.root)],
);

export const entries = sqliteTable(
  "entries",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    stream: text().notNull(),
    at: text().notNull(),
    body: text({ mode: "json" }).notNull(),
  },
  (table) => [index("entries_stream_id").on(table.stream, table.id)],
);

export const asks = sqliteTable(
  "asks",
  {
    id: text().primaryKey(),
    kind: text({ enum: AskType }).notNull(),
    slug: text(),
    state: text({ enum: AskState }).notNull(),
    at: text().notNull(),
    closed: text(),
    body: text({ mode: "json" }).$type<Ask>().notNull(),
  },
  (table) => [index("asks_state_kind").on(table.state, table.kind), index("asks_closed").on(table.closed)],
);

export const limitCurves = sqliteTable(
  "limit_curves",
  {
    startedAt: integer("started_at").notNull(),
    kind: text().notNull(),
    model: text().notNull(),
    endsAt: integer("ends_at").notNull(),
    account: text(),
    percentUsed: real("percent_used").notNull(),
    marks: packedMarks().notNull(),
  },
  (table) => [primaryKey({ columns: [table.startedAt, table.kind, table.model] })],
);

export const spendHours = sqliteTable(
  "spend_hours",
  {
    hour: integer().notNull(),
    conversation: text().notNull(),
    model: text().notNull(),
    output: integer().notNull(),
    input: integer().notNull(),
    writtenShort: integer("written_short").notNull(),
    writtenLong: integer("written_long").notNull(),
    cacheReads: integer("cache_reads").notNull(),
    usd: real(),
    workedMs: integer("worked_ms").notNull(),
    project: text(),
    team: text(),
    ticket: text(),
    replies: packedReplies().notNull(),
  },
  (table) => [primaryKey({ columns: [table.hour, table.conversation, table.model] })],
);

export const spendFiles = sqliteTable("spend_files", {
  file: text().primaryKey(),
  offset: integer().notNull(),
  seam: text().notNull().default(""),
  pace: text({ mode: "json" }),
});
