import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import sharp from "sharp";
import { isInside, stemOf } from "../../../../lib/file.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { PictureSquare } from "../../../../shared/utils/project/index.ts";
import { Uploads } from "../../attachment/upload.ts";
import { ProjectEdit } from "../edit.ts";
import { type Bench, ProjectBench } from "./room.ts";

export interface PictureAsk {
  path: string;
  /** The part of it to show, or all of it. */
  square?: PictureSquare;
}

const EDGE = 512;
const VECTOR_DPI = 288;

const cut = async (path: string, { side, x, y }: PictureSquare): Promise<Buffer> => {
  const picture = sharp(await sharp(path, { density: VECTOR_DPI }).rotate().png().toBuffer());
  const { height, width } = await picture.metadata();
  const edge = Math.max(1, Math.round(Math.min(height, width) * side));
  const startOf = (length: number, centre: number): number =>
    Math.round(Math.min(Math.max(length * centre - edge / 2, 0), length - edge));
  return picture
    .extract({ height: edge, left: startOf(width, x), top: startOf(height, y), width: edge })
    .resize(EDGE, EDGE, { withoutEnlargement: true })
    .png()
    .toBuffer();
};

/** Gives a picture on the bench a path that lasts: its own where the project holds it whole, and a copy in Sidecar's uploads where it was cut or made here. */
const keep = async (bench: Bench, { path, square }: PictureAsk): Promise<string> => {
  const file = ProjectBench.fileOn(bench, path);
  if (!ProjectEdit.isPicture(file)) throw new Refusal(`${path} is not an image file Sidecar can show`);
  if (square) {
    const { path: kept } = await Uploads.attach({ bytes: await cut(file, square), name: `${stemOf(file)}.png` });
    return kept;
  }
  if (!isInside(bench.room, file)) return file;
  return (await Uploads.attach({ bytes: await readFile(file), name: basename(file) })).path;
};

export const ProjectPicture = { keep };
