import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { readTextSafe } from "../../../../lib/file.ts";

/** A file at one moment. */
export type Content = { text: string } | { isGone: true };

const GONE: Content = { isGone: true };
// Past it, or holding a NUL byte, a file is not reviewable.
const MAX_BYTES = 4 * 1024 * 1024;

const isPlain = (text: string): boolean => text.length < MAX_BYTES && !text.includes("\u0000");

const at = (path: string): Content | undefined => {
  if (!existsSync(path)) return GONE;
  if (statSync(path).size > MAX_BYTES) return undefined;
  const text = readTextSafe(path);
  return typeof text === "string" && isPlain(text) ? { text } : undefined;
};

const isGone = (content: Content): content is { isGone: true } => "isGone" in content;

const textOf = (content: Content): string => (isGone(content) ? "" : content.text);

const isSame = (a: Content, b: Content): boolean => isGone(a) === isGone(b) && textOf(a) === textOf(b);

const write = (path: string, content: Content): void => {
  if (isGone(content)) return rmSync(path, { force: true });
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content.text);
};

export const Contents = { GONE, at, isGone, isSame, textOf, write };
