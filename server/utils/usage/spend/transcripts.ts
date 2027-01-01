import { createHash } from "node:crypto";
import { readdir, stat } from "node:fs/promises";
import { join, sep } from "node:path";
import { sortBy } from "es-toolkit";
import { stemOf } from "../../../../lib/file.ts";
import { db } from "../../../db/index.ts";
import { spendFiles } from "../../../db/schema.ts";
import { keyOf, projectsHome } from "../../conversation/list/paths.ts";
import { ReadOn } from "../../conversation/row/read-on.ts";
import type { FileRead } from "./hours.ts";

export interface Unread {
  path: string;
  conversation: string;
  isOwn: boolean;
  bornMs: number;
  size: number;
  read: FileRead;
}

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
    const was: FileRead = reads.get(file) ?? { file, offset: 0 };
    if (!now || now.size === was.offset) continue;
    const [, id = "", ...within] = name.split(sep);
    const place = ReadOn.resume(path, was);
    found.push({
      path,
      conversation: keyOf(stemOf(id)),
      isOwn: !within.length,
      bornMs: now.birthtimeMs,
      size: now.size,
      read: place.offset ? was : { file, offset: 0 },
    });
  }
  return sortBy(found, ["bornMs"]);
};

export const SpendTranscripts = { unread };
