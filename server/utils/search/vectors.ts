import z from "zod";
import { sqlite } from "../../db/index.ts";

export interface Near {
  row: number;
  distance: number;
}

export interface RowsOfInput<S extends z.ZodType> {
  query: string;
  rows: unknown[];
  schema: S;
}

export const rowsOf = <S extends z.ZodType>({ query, rows, schema }: RowsOfInput<S>): z.output<S>[] =>
  rows.flatMap((row) => {
    const parsed = schema.safeParse(row);
    if (parsed.success) return [parsed.data];
    console.error(`[search] a ${query} row does not parse, so it is left out`, z.prettifyError(parsed.error));
    return [];
  });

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
  const rows = sqlite().prepare("SELECT count(*) AS all_rows FROM search_vectors").all();
  const [row] = rowsOf({ query: "vector count", rows, schema: CountRow });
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
  const params = among ? [blobOf(vector), k, JSON.stringify(among)] : [blobOf(vector), k];
  const rows = sqlite()
    .prepare(
      `SELECT rowid AS row, distance FROM search_vectors WHERE embedding MATCH ? AND k = ? ${filter} ORDER BY distance`,
    )
    .all(...params);
  return rowsOf({ query: "nearest", rows, schema: NearRow });
};

export const Vectors = { create, drop, load, nearest, put, remove, size };
