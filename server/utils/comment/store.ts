import { renameSync } from "node:fs";
import z from "zod";
import { documentSlug } from "../../../lib/comment.ts";
import { Documents } from "../../db/documents.ts";

const KIND = "comments";

const Comments = z.object({ threads: z.array(z.unknown()) });

const read = (path: string): unknown[] =>
  Documents.get({ kind: KIND, key: documentSlug(path), schema: Comments })?.threads ?? [];

const write = (path: string, threads: unknown[]): void =>
  Documents.put({ kind: KIND, key: documentSlug(path), value: { threads } });

const at = (path: string): number | undefined => Documents.at(KIND, documentSlug(path));

/** Moves a file with its comments, which are kept under its path. */
const move = (from: string, to: string): void => {
  const was = documentSlug(from);
  renameSync(from, to);
  const now = documentSlug(to);
  Documents.drop(KIND, now);
  Documents.rekey({ kind: KIND, from: was, to: now });
};

export const StoredComments = { KIND, at, move, read, write };
