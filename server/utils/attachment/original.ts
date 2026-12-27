import { stat } from "node:fs/promises";
import { basename } from "node:path";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { AttachedFile } from "../../../shared/types/file.ts";
import { Documents } from "../../db/documents.ts";

const KIND = "attached";
const Path = z.string();

const attach = async (path: string): Promise<AttachedFile> => {
  const name = basename(path);
  const found = await stat(path).catch(() => undefined);
  if (!found?.isFile()) throw new Refusal(`${name} was moved or deleted before it was attached.`);
  Documents.put({ kind: KIND, key: path, value: path });
  return { name, path };
};

// Any chat may read these, since a channel or a ticket shows the file with no conversation that named it.
const has = (path: string): boolean => !!Documents.get({ kind: KIND, key: path, schema: Path });

export const Originals = { attach, has };
