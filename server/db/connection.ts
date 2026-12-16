import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { drizzle, type NodeSQLiteDatabase } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { importJson } from "./import-json.ts";

type Connection = NodeSQLiteDatabase & { $client: DatabaseSync };

const open = (): Connection => {
  mkdirSync(Sidecar.home(), { recursive: true });
  const client = new DatabaseSync(join(Sidecar.home(), "sidecar.db"), { allowExtension: true });
  client.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;");
  const db = drizzle({ client });
  migrate(db, { migrationsFolder: join(Sidecar.root(), "server", "db", "migrations") });
  importJson(db);
  return db;
};

let opened: Connection | undefined;

export const db = (): Connection => (opened ??= open());

export const sqlite = (): DatabaseSync => db().$client;
