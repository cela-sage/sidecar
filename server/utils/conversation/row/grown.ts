import { createHash } from "node:crypto";
import { readdir, stat } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { sortBy } from "es-toolkit";
import { listDir, stemOf } from "../../../../lib/file.ts";
import { keyOf, projectsHome } from "../list/paths.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { ReadOn, type Place } from "./read-on.ts";

export interface GrownFile {
  path: string;
  file: string;
  conversation: string;
  isOwn: boolean;
  bornMs: number;
  size: number;
  offset: number;
}

export type PlaceOfFile = (file: string) => Place | undefined;

const isTranscript = (name: string): boolean => name.endsWith(".jsonl");

const nameFor = (name: string): string => createHash("sha256").update(name).digest("hex").slice(0, 12);

const grownOf = async (names: string[], placeOf: PlaceOfFile): Promise<GrownFile[]> => {
  const found: GrownFile[] = [];
  for (const name of names) {
    const path = join(projectsHome(), name);
    const now = await stat(path).catch(() => undefined);
    const file = nameFor(name);
    const was = placeOf(file) ?? { offset: 0 };
    if (!now || now.size === was.offset) continue;
    const [, id = "", ...within] = name.split(sep);
    found.push({
      path,
      file,
      conversation: keyOf(stemOf(id)),
      isOwn: !within.length,
      bornMs: now.birthtimeMs,
      size: now.size,
      offset: ReadOn.resume(path, was).offset,
    });
  }
  return sortBy(found, ["bornMs"]);
};

/** Every transcript with something new, the oldest first, so what it holds goes to the conversation it was made in and not to its copy. */
const all = async (placeOf: PlaceOfFile): Promise<GrownFile[]> =>
  grownOf((await readdir(projectsHome(), { recursive: true, encoding: "utf8" })).filter(isTranscript), placeOf);

const among = (keys: string[], placeOf: PlaceOfFile): Promise<GrownFile[]> => {
  const paths = keys.flatMap((key) => {
    const own = transcriptOf(key)?.path;
    if (!own) return [];
    const dir = join(own.slice(0, -".jsonl".length), "subagents");
    return [
      own,
      ...listDir(dir)
        .filter(isTranscript)
        .map((name) => join(dir, name)),
    ];
  });
  return grownOf(
    paths.map((path) => relative(projectsHome(), path)),
    placeOf,
  );
};

export const Grown = { all, among };
