import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { Json } from "../../lib/json.ts";
import { CanvasIndex, type CanvasPatch } from "../../shared/types/canvas.ts";
import { readArtifact, writeArtifact } from "./artifact/page.ts";

interface CanvasSource {
  index: CanvasIndex;
  path: string;
}

const NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;

const isName = (name: string): boolean => NAME.test(name);

const folderOf = (path: string): string => join(dirname(path), basename(path, ".canvas"));

const fileOf = (path: string, name: string): string => {
  if (!isName(name)) throw createError({ statusCode: 400, statusMessage: `'${name}' is no file of a canvas` });
  return join(folderOf(path), name);
};

const source = async (slug: string): Promise<CanvasSource> => {
  const read = await readArtifact(slug);
  if (read?.format !== "canvas") throw createError({ statusCode: 404, statusMessage: `no canvas matching '${slug}'` });
  const index = Json.parse(CanvasIndex, read.text);
  if (!index) throw createError({ statusCode: 422, statusMessage: `'${read.title}' is not a canvas Sidecar can read` });
  return { index, path: read.path };
};

const merged = (index: CanvasIndex, patch: CanvasPatch): CanvasIndex => {
  const boards = { ...index.boards };
  for (const [file, place] of Object.entries(patch.boards ?? {})) {
    const held = boards[file];
    if (held) boards[file] = { ...held, ...place };
  }
  const dropped = new Set(patch.drop);
  const notes = Object.fromEntries(
    Object.entries({ ...index.notes, ...patch.notes }).filter(([id]) => !dropped.has(id)),
  );
  return { ...index, boards, notes };
};

const BLANK = "<!doctype html><html><body></body></html>";

// A canvas framed where only one page fits, in a chat reply or a channel's thumbnail, shows its first board.
const cover = async ({ path, text }: { path: string; text: string }): Promise<string> => {
  const index = Json.parse(CanvasIndex, text);
  if (!index) return BLANK;
  const [first] = [...index.order, ...Object.keys(index.boards)].filter((file) => !!index.boards[file] && isName(file));
  return first ? readFile(fileOf(path, first), "utf8").catch(() => BLANK) : BLANK;
};

// Merged into what is on disk at the moment of the write, so a move never undoes a board Claude added meanwhile.
const change = async ({ patch, slug }: { patch: CanvasPatch; slug: string }): Promise<CanvasIndex> => {
  const { index, path } = await source(slug);
  const next = merged(index, patch);
  await writeArtifact({ path, text: `${JSON.stringify(next, undefined, 2)}\n` });
  return next;
};

export const Canvas = { change, cover, fileOf, isName, source };
