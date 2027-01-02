import z from "zod";
import { sqlite } from "../../db/index.ts";
import { readRows } from "./rows.ts";

export interface Near {
  row: number;
  distance: number;
}

const NearRow = z.object({ row: z.number(), distance: z.number() });
const CountRow = z.object({ all_rows: z.number() });

export interface NearestAsk {
  vector: Float32Array;
  k: number;
  among?: number[];
}

let loaded = false;

const blobOf = (vector: Float32Array): Uint8Array =>
  new Uint8Array(vector.buffer, vector.byteOffset, vector.byteLength);

const load = async (): Promise<void> => {
  if (loaded) return;
  const { getLoadablePath } = await import("sqlite-vec");
  sqlite().loadExtension(getLoadablePath());
  loaded = true;
};

// The dimension is a setting and the module exists only after load, so this table is made here and not by a migration.
const create = (dimensions: number): void => {
  sqlite().exec(
    `CREATE VIRTUAL TABLE IF NOT EXISTS search_vectors USING vec0(embedding float[${dimensions}] distance_metric=cosine)`,
  );
};

const drop = (): void => {
  sqlite().exec("DROP TABLE IF EXISTS search_vectors");
};

const size = (): number => {
  const sql = "SELECT count(*) AS all_rows FROM search_vectors";
  const [row] = readRows({ query: "vector count", sql, schema: CountRow });
  return row?.all_rows ?? 0;
};

const put = (rows: { row: number; vector: Float32Array }[]): void => {
  const insert = sqlite().prepare("INSERT INTO search_vectors(rowid, embedding) VALUES (?, ?)");
  for (const { row, vector } of rows) insert.run(BigInt(row), blobOf(vector));
};

const remove = (row: number): void => {
  if (loaded) sqlite().prepare("DELETE FROM search_vectors WHERE rowid = ?").run(BigInt(row));
};

const nearest = ({ vector, k, among }: NearestAsk): Near[] => {
  const filter = among ? "AND rowid IN (SELECT value FROM json_each(?))" : "";
  return readRows({
    query: "nearest",
    sql: `SELECT rowid AS row, distance FROM search_vectors WHERE embedding MATCH ? AND k = ? ${filter} ORDER BY distance`,
    params: [blobOf(vector), k, ...(among ? [JSON.stringify(among)] : [])],
    schema: NearRow,
  });
};

export const Vectors = { blobOf, create, drop, load, nearest, put, remove, size };
