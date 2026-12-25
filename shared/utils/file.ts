import type { TreeEntry } from "../types/file.ts";
import { plural } from "./text.ts";

export type FileKind = "audio" | "image" | "markdown" | "notebook" | "page" | "pdf" | "video";

// What Chrome draws natively, so a tiff or a heic never offers a preview that comes up blank.
const EXTENSIONS: Record<FileKind, readonly string[]> = {
  audio: ["aac", "flac", "m4a", "mp3", "oga", "ogg", "opus", "wav"],
  image: ["apng", "avif", "bmp", "gif", "ico", "jpeg", "jpg", "png", "svg", "webp"],
  markdown: ["markdown", "md"],
  notebook: ["ipynb"],
  page: ["htm", "html"],
  pdf: ["pdf"],
  video: ["m4v", "mov", "mp4", "ogv", "webm"],
};

const isKind = (name: string): name is FileKind => Object.hasOwn(EXTENSIONS, name);

const KIND_OF = new Map(
  Object.entries(EXTENSIONS).flatMap(([kind, list]) =>
    isKind(kind) ? list.map((extension) => [extension, kind] as const) : [],
  ),
);

const extensionOf = (path: string): string => {
  const name = path.split("/").pop() ?? "";
  return name.includes(".") ? (name.split(".").pop() ?? "").toLowerCase() : "";
};

const of = (path: string): FileKind | undefined => KIND_OF.get(extensionOf(path));

const nameOf = (path: string): string => path.split("/").at(-1) ?? path;

const MEDIA = new Set<FileKind | undefined>(["audio", "image", "video"]);

/** A picture, a sound or a video, which a page shows and plays without reading it. */
const isMedia = (path: string): boolean => MEDIA.has(of(path));

export const FileKind = { extensionOf, isMedia, nameOf, of };

/** One file by its name, "map.ts", and several by their count, "3 files". */
export const filesNamed = (paths: readonly string[]): string => {
  const [only] = paths;
  return only && paths.length === 1 ? nameOf(only) : plural(paths.length, "file");
};

export const foldersFirst = (a: TreeEntry, b: TreeEntry): number => {
  if (a.kind === b.kind) return a.name.localeCompare(b.name);
  return a.kind === "dir" ? -1 : 1;
};
