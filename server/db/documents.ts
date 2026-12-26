import { EventEmitter } from "node:events";
import { and, eq } from "drizzle-orm";
import type z from "zod";
import { db } from "./index.ts";
import { documents } from "./schema.ts";

export interface Kept<T> {
  key: string;
  at: number;
  value: T;
}

export interface DocumentGetOptions<T> {
  kind: string;
  key: string;
  schema: z.ZodType<T>;
}

const written = new EventEmitter<{ written: [string] }>().setMaxListeners(0);

/** Says when a document of these kinds is written or dropped, and hands back its stop. */
const follow = (kinds: string[], heard: () => void): (() => void) => {
  const onWritten = (kind: string): void => {
    if (kinds.includes(kind)) heard();
  };
  written.on("written", onWritten);
  return () => written.off("written", onWritten);
};

const get = <T>({ kind, key, schema }: DocumentGetOptions<T>): T | undefined => {
  const [row] = db()
    .select({ value: documents.value })
    .from(documents)
    .where(and(eq(documents.kind, kind), eq(documents.key, key)))
    .all();
  const read = row && schema.safeParse(row.value);
  return read?.success ? read.data : undefined;
};

const at = (kind: string, key: string): number | undefined => {
  const [row] = db()
    .select({ at: documents.at })
    .from(documents)
    .where(and(eq(documents.kind, kind), eq(documents.key, key)))
    .all();
  return row?.at;
};

const all = <T>(kind: string, schema: z.ZodType<T>): Kept<T>[] =>
  db()
    .select()
    .from(documents)
    .where(eq(documents.kind, kind))
    .all()
    .flatMap(({ key, at, value }) => {
      const read = schema.safeParse(value);
      return read.success ? [{ key, at, value: read.data }] : [];
    });

export interface DocumentPutOptions {
  kind: string;
  key: string;
  value: unknown;
  at?: number;
}

const put = ({ kind, key, value, at = Date.now() }: DocumentPutOptions): void => {
  db()
    .insert(documents)
    .values({ kind, key, at, value })
    .onConflictDoUpdate({ target: [documents.kind, documents.key], set: { at, value } })
    .run();
  written.emit("written", kind);
};

const claim = ({ kind, key, value, at = Date.now() }: DocumentPutOptions): void => {
  db().insert(documents).values({ kind, key, at, value }).onConflictDoNothing().run();
  written.emit("written", kind);
};

export interface DocumentRekeyOptions {
  kind: string;
  from: string;
  to: string;
}

const rekey = ({ kind, from, to }: DocumentRekeyOptions): void => {
  db()
    .update(documents)
    .set({ key: to })
    .where(and(eq(documents.kind, kind), eq(documents.key, from)))
    .run();
  written.emit("written", kind);
};

const drop = (kind: string, key: string): boolean => {
  const { changes } = db()
    .delete(documents)
    .where(and(eq(documents.kind, kind), eq(documents.key, key)))
    .run();
  if (changes) written.emit("written", kind);
  return changes > 0;
};

export interface KeptMap<T> {
  get: (key: string) => T | undefined;
  set: (key: string, value: T) => void;
}

export interface KeptOptions<T> {
  kind: string;
  schema: z.ZodType<T>;
}

// Read once and written through, so a cache in memory keeps what it learned across a restart.
const kept = <T>({ kind, schema }: KeptOptions<T>): KeptMap<T> => {
  let held: Map<string, T> | undefined;
  const loaded = (): Map<string, T> => (held ??= new Map(all(kind, schema).map(({ key, value }) => [key, value])));
  return {
    get: (key) => loaded().get(key),
    set: (key, value) => {
      loaded().set(key, value);
      put({ kind, key, value });
    },
  };
};

export const Documents = { all, at, claim, drop, follow, get, kept, put, rekey };
