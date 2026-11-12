import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { basename, join } from "node:path";
import { desc } from "drizzle-orm";
import type { NodeSQLiteDatabase } from "drizzle-orm/node-sqlite";
import z from "zod";
import { readTextSafe } from "../../lib/files.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { Json } from "../../lib/json.ts";
import { documents, entries, events } from "./schema.ts";

interface Doc {
  kind: string;
  key: string;
  at: number;
  value: unknown;
}

interface Line {
  stream: string;
  at: string;
  body: unknown;
}

interface Found {
  docs: Doc[];
  lines: Line[];
  retired: string[];
}

const EventLine = z.object({
  topic: z.string(),
  key: z.string().optional(),
  at: z.string(),
  data: z.record(z.string(), z.unknown()),
});
const Stamped = z.object({ at: z.union([z.number(), z.string()]).optional() }).catch({});
const Keyed = z.record(z.string(), z.unknown());
const Listed = z.array(z.record(z.string(), z.unknown()));

const BATCH = 500;

const home = (...parts: string[]): string => join(Sidecar.home(), ...parts);

const linesOf = (file: string): unknown[] =>
  readFileSync(file, "utf8")
    .split("\n")
    .flatMap((line) => {
      if (!line.trim()) return [];
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });

const millisOf = (value: unknown): number => {
  const { at } = Stamped.parse(value);
  const ms = typeof at === "string" ? Date.parse(at) : at;
  return ms && Number.isFinite(ms) ? ms : Date.now();
};

const isoOf = (value: unknown): string => new Date(millisOf(value)).toISOString();

const keyedFile = (name: string, kind: string): Found => {
  const file = home(name);
  if (!existsSync(file)) return { docs: [], lines: [], retired: [] };
  const map = Json.parse(Keyed, readTextSafe(file)) ?? {};
  const docs = Object.entries(map).map(([key, value]) => ({ kind, key, at: millisOf(value), value }));
  return { docs, lines: [], retired: [file] };
};

export interface ListedFileOptions {
  name: string;
  kind: string;
  keyOf: (row: Record<string, unknown>) => string;
}

const listedFile = ({ name, kind, keyOf }: ListedFileOptions): Found => {
  const file = home(name);
  if (!existsSync(file)) return { docs: [], lines: [], retired: [] };
  const rows = Json.parse(Listed, readTextSafe(file)) ?? [];
  return {
    docs: rows.map((row) => ({ kind, key: keyOf(row), at: millisOf(row), value: row })),
    lines: [],
    retired: [file],
  };
};

const folderOfDocs = (name: string, kind: string): Found => {
  const folder = home(name);
  if (!existsSync(folder)) return { docs: [], lines: [], retired: [] };
  const docs = readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .flatMap((file) => {
      const value = Json.of(readTextSafe(join(folder, file)));
      return value ? [{ kind, key: basename(file, ".json"), at: millisOf(value), value }] : [];
    });
  return { docs, lines: [], retired: [folder] };
};

const logFile = (name: string, stream: string): Found => {
  const file = home(name);
  if (!existsSync(file)) return { docs: [], lines: [], retired: [] };
  return { docs: [], lines: linesOf(file).map((body) => ({ stream, at: isoOf(body), body })), retired: [file] };
};

const folderOfLogs = (name: string, prefix: string): Found => {
  const folder = home(name);
  if (!existsSync(folder)) return { docs: [], lines: [], retired: [] };
  const lines = readdirSync(folder)
    .filter((file) => file.endsWith(".jsonl"))
    .flatMap((file) =>
      linesOf(join(folder, file)).map((body) => ({
        stream: `${prefix}${basename(file, ".jsonl")}`,
        at: isoOf(body),
        body,
      })),
    );
  const stands = readdirSync(folder)
    .filter((file) => file.endsWith(".stands.json"))
    .flatMap((file) => {
      const value = Json.of(readTextSafe(join(folder, file)));
      return value ? [{ kind: "stands", key: basename(file, ".stands.json"), at: Date.now(), value }] : [];
    });
  return { docs: stands, lines, retired: [folder] };
};

const trashedHistory = (): Found => {
  const folder = home("trash");
  if (!existsSync(folder)) return { docs: [], lines: [], retired: [] };
  const files = readdirSync(folder).filter((file) => file.endsWith(".jsonl"));
  const lines = files.flatMap((file) =>
    linesOf(join(folder, file)).map((body) => ({
      stream: `trashed-history:${basename(file, ".jsonl")}`,
      at: isoOf(body),
      body,
    })),
  );
  return { docs: [], lines, retired: files.map((file) => join(folder, file)) };
};

const faces = (): Found => {
  const found = logFile("agents.jsonl", "");
  const docs = found.lines.flatMap(({ body }) => {
    const key = Keyed.safeParse(body).data?.key;
    return typeof key === "string" ? [{ kind: "face", key, at: millisOf(body), value: body }] : [];
  });
  return { docs, lines: [], retired: found.retired };
};

const retire = (path: string): void => {
  const folder = home("imported");
  mkdirSync(folder, { recursive: true });
  const kept = join(folder, basename(path));
  renameSync(path, existsSync(kept) ? `${kept}.${Date.now()}` : kept);
};

const inBatches = <T>(rows: T[], insert: (batch: T[]) => void): void => {
  for (let at = 0; at < rows.length; at += BATCH) insert(rows.slice(at, at + BATCH));
};

const importEvents = (db: NodeSQLiteDatabase): void => {
  const file = home("events.jsonl");
  if (!existsSync(file)) return;
  const rows = linesOf(file).flatMap((line) => {
    const read = EventLine.safeParse(line);
    return read.success ? [read.data] : [];
  });
  db.transaction((tx) => inBatches(rows, (batch) => tx.insert(events).values(batch).run()));
  retire(file);
  console.info(`[db] imported ${rows.length} events`);
};

const importStores = (db: NodeSQLiteDatabase): void => {
  const found = [
    keyedFile("notices-done.json", "notice.done"),
    keyedFile("notices-hidden.json", "notice.hidden"),
    keyedFile("notices-read.json", "notice.read"),
    keyedFile("seen.json", "seen"),
    keyedFile("runs.json", "run-configs"),
    keyedFile("tracked.json", "tracked"),
    listedFile({ name: "shell-runs.json", kind: "shell.run", keyOf: (row) => String(row.id) }),
    listedFile({ name: "blocked.json", kind: "blocked", keyOf: (row) => String(row.id) }),
    listedFile({ name: "moving.json", kind: "hold", keyOf: (row) => String(row.pid) }),
    folderOfDocs("commands", "commands"),
    folderOfDocs("usage", "usage"),
    folderOfDocs("links", "links"),
    folderOfDocs("board-marks", "board-marks"),
    folderOfDocs("web", "web"),
    folderOfDocs("comments", "comments"),
    logFile("moves.jsonl", "moves"),
    faces(),
    folderOfLogs("channels", "channel:"),
    folderOfLogs("history", "history:"),
    trashedHistory(),
  ];
  const docs = found.flatMap((one) => one.docs);
  const lines = found.flatMap((one) => one.lines);
  const retired = found.flatMap((one) => one.retired);
  if (!retired.length) return;
  const [last] = db.select({ id: events.id }).from(events).orderBy(desc(events.id)).limit(1).all();
  const channels = existsSync(home("channels"))
    ? readdirSync(home("channels")).flatMap((name) => (name.endsWith(".offset") ? [basename(name, ".offset")] : []))
    : [];
  const offsets = channels.map((slug) => ({ kind: "channel-offset", key: slug, at: Date.now(), value: last?.id ?? 0 }));
  db.transaction((tx) => {
    inBatches([...docs, ...offsets], (batch) => tx.insert(documents).values(batch).onConflictDoNothing().run());
    inBatches(lines, (batch) => tx.insert(entries).values(batch).run());
  });
  for (const path of retired) retire(path);
  console.info(`[db] imported ${docs.length} documents and ${lines.length} entries from ${retired.length} files`);
};

// The files the server kept before SQLite move in once, on the first boot that finds them, then wait in imported/.
export const importJson = (db: NodeSQLiteDatabase): void => {
  importEvents(db);
  importStores(db);
};
