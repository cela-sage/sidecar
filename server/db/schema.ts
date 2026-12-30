import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { AskState, AskType, type Ask } from "../../shared/types/asks.ts";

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
    kind: text({ enum: ["agent", "channel", "decision", "post", "dm"] }).notNull(),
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
