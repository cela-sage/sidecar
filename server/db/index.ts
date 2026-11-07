import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { drizzle, type NodeSQLiteDatabase } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { importJson } from "./import-json.ts";

const open = (): NodeSQLiteDatabase => {
  mkdirSync(Sidecar.home(), { recursive: true });
  const client = new DatabaseSync(join(Sidecar.home(), "sidecar.db"));
  client.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;");
  const db = drizzle({ client });
  migrate(db, { migrationsFolder: join(Sidecar.root(), "server", "db", "migrations") });
  importJson(db);
  return db;
};

let opened: NodeSQLiteDatabase | undefined;

export const db = (): NodeSQLiteDatabase => (opened ??= open());
