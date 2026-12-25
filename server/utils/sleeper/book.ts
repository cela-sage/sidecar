import { sumBy } from "es-toolkit";
import z from "zod";
import { Documents } from "../../db/documents.ts";

const KIND = "sleeper";
const Measured = z.object({
  /** When its files were measured, which holds until it works again. */
  at: z.number(),
  bytes: z.number(),
  askedAt: z.number().optional(),
});
export type Measured = z.infer<typeof Measured>;

const of = (key: string): Measured | undefined => Documents.get({ kind: KIND, key, schema: Measured });

const put = (key: string, value: Measured): void => Documents.put({ kind: KIND, key, value });

/** What stayed is unsaved work the user knows of, so it is never asked about again. */
const cleaned = (key: string): void => put(key, { at: Date.now(), bytes: 0, askedAt: Date.now() });

const bytesOf = (keys: string[]): number => sumBy(keys, (key) => of(key)?.bytes ?? 0);

export const SleeperBook = { bytesOf, cleaned, of, put };
