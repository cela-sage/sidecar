import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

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
