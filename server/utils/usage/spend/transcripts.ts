import { createHash } from "node:crypto";
import { readdir, stat } from "node:fs/promises";
import { join, sep } from "node:path";
import { sortBy } from "es-toolkit";
import { stemOf } from "../../../../lib/file.ts";
import { db } from "../../../db/index.ts";
import { spendFiles } from "../../../db/schema.ts";
import { keyOf, projectsHome } from "../../conversation/list/paths.ts";
import { readRange } from "../../conversation/list/transcripts.ts";
import type { FileRead } from "./hours.ts";

export interface Unread {
  path: string;
  conversation: string;
  isOwn: boolean;
  bornMs: number;
  size: number;
  read: FileRead;
}

export interface Piece {
  text: string;
  end: number;
}

const PIECE_BYTES = 1024 * 1024;
const LONGEST_LINE_BYTES = 256 * 1024 * 1024;

const nameFor = (name: string): string => createHash("sha256").update(name).digest("hex").slice(0, 12);

/** Every transcript with something new, the oldest first, so a reply goes to the conversation it was made in and not to its copy. */
const unread = async (): Promise<Unread[]> => {
  const kept = db().select().from(spendFiles).all();
  const reads = new Map(kept.map((one) => [one.file, one]));
  const found: Unread[] = [];
  for (const name of await readdir(projectsHome(), { recursive: true, encoding: "utf8" })) {
    if (!name.endsWith(".jsonl")) continue;
    const path = join(projectsHome(), name);
    const now = await stat(path).catch(() => undefined);
    const file = nameFor(name);
    const was = reads.get(file) ?? { file, offset: 0 };
    if (!now || now.size === was.offset) continue;
    const [, id = "", ...within] = name.split(sep);
    found.push({
      path,
      conversation: keyOf(stemOf(id)),
      isOwn: !within.length,
      bornMs: now.birthtimeMs,
      size: now.size,
      read: now.size < was.offset ? { ...was, offset: 0 } : was,
    });
  }
  return sortBy(found, ["bornMs"]);
};

const pieceOf = ({ path, read: { offset }, size }: Unread): Piece | undefined => {
  for (let bytes = PIECE_BYTES; bytes <= LONGEST_LINE_BYTES; bytes *= 4) {
    const piece = readRange({ path, from: offset, to: offset + bytes });
    if (piece?.text) return piece;
    if (offset + bytes >= size) return undefined;
  }
  return undefined;
};

export const SpendTranscripts = { pieceOf, unread };
