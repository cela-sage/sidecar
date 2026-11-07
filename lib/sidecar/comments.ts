import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { basename, dirname, extname } from "node:path";

// A .md has no <script> to hold its threads, so an artifact keeps them in one trailing comment.
export const MD_SEED = /(<!-- rv:seed\n)([\s\S]*?)(\n-->\n?)/;

export function realPath(path: string): string {
  try {
    return realpathSync.native(path);
  } catch {
    return path;
  }
}

// Hashed on the real path, native so case settles too, so a symlink or a Mode/mode alias is one document; the hash keeps two README.md apart.
export function documentSlug(path: string): string {
  const real = realPath(path);
  const stem = basename(real, extname(real)).replace(/[^a-zA-Z0-9._-]+/g, "-");
  return `${stem}--${createHash("sha1").update(real).digest("hex").slice(0, 6)}`;
}

// Only a page or a .md in the artifacts folder has room for its threads, so every other file keeps them in the store.
export function isStoredDocument(path: string, artifactsDir: string): boolean {
  return dirname(path) !== artifactsDir || !/\.(html|md)$/i.test(path);
}

export function hasLegacyBlock(text: string): boolean {
  return MD_SEED.test(text);
}

export function withoutLegacyBlock(text: string): string {
  return text.replace(MD_SEED, "").replace(/\n+$/, "\n");
}
