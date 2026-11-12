import { and, count, eq, gt, like, max } from "drizzle-orm";
import type z from "zod";
import { db } from "./index.ts";
import { entries } from "./schema.ts";

export interface StreamAppendOptions {
  stream: string;
  body: unknown;
  at?: string;
}

const append = ({ stream, body, at = new Date().toISOString() }: StreamAppendOptions): void => {
  db().insert(entries).values({ stream, at, body }).run();
};

export interface StreamReadOptions<T> {
  stream: string;
  schema: z.ZodType<T>;
  since?: number;
}

const read = <T>({ stream, schema, since = 0 }: StreamReadOptions<T>): T[] =>
  db()
    .select({ body: entries.body })
    .from(entries)
    .where(and(eq(entries.stream, stream), gt(entries.id, since)))
    .orderBy(entries.id)
    .all()
    .flatMap(({ body }) => {
      const parsed = schema.safeParse(body);
      return parsed.success ? [parsed.data] : [];
    });

const signature = (stream: string): string | undefined => {
  const [row] = db()
    .select({ size: count(), last: max(entries.id) })
    .from(entries)
    .where(eq(entries.stream, stream))
    .all();
  return row?.size ? `${row.size}:${row.last}` : undefined;
};

const names = (prefix: string): string[] =>
  db()
    .selectDistinct({ stream: entries.stream })
    .from(entries)
    .where(like(entries.stream, `${prefix}%`))
    .all()
    .map(({ stream }) => stream.slice(prefix.length));

const rename = (from: string, to: string): void => {
  db().update(entries).set({ stream: to }).where(eq(entries.stream, from)).run();
};

export const Streams = { append, names, read, rename, signature };
