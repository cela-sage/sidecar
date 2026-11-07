import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { basename, join } from "node:path";
import type { NodeSQLiteDatabase } from "drizzle-orm/node-sqlite";
import z from "zod";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { events } from "./schema.ts";

const EventLine = z.object({
  topic: z.string(),
  key: z.string().optional(),
  at: z.string(),
  data: z.record(z.string(), z.unknown()),
});

const BATCH = 500;

const linesOf = <T>(file: string, schema: z.ZodType<T>): T[] =>
  readFileSync(file, "utf8")
    .split("\n")
    .flatMap((line) => {
      if (!line.trim()) return [];
      try {
        const read = schema.safeParse(JSON.parse(line));
        return read.success ? [read.data] : [];
      } catch {
        return [];
      }
    });

const retire = (file: string): void => {
  const folder = join(Sidecar.home(), "imported");
  mkdirSync(folder, { recursive: true });
  renameSync(file, join(folder, basename(file)));
};

const importEvents = (db: NodeSQLiteDatabase): void => {
  const file = join(Sidecar.home(), "events.jsonl");
  if (!existsSync(file)) return;
  const rows = linesOf(file, EventLine);
  db.transaction((tx) => {
    for (let at = 0; at < rows.length; at += BATCH) tx.insert(events).values(rows.slice(at, at + BATCH)).run();
  });
  retire(file);
  console.log(`[db] imported ${rows.length} events from ${file}`);
};

// The files the server kept before SQLite move in once, on the first boot that finds them, then wait in imported/.
export const importJson = (db: NodeSQLiteDatabase): void => {
  importEvents(db);
};
