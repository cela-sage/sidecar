import {
  closeSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { stat } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { isObject } from "./text.ts";
import { Json } from "./json.ts";

export interface AtomicWrite {
  path: string;
  text: string;
  mode?: number;
}

export const writeAtomic = ({ path, text, mode }: AtomicWrite): void => {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  writeFileSync(temp, text, { mode });
  renameSync(temp, path);
};

export const isInside = (root: string, path: string): boolean => {
  const from = resolve(root);
  const to = resolve(path);
  return to === from || to.startsWith(from + sep);
};

export const mtimeOf = (path: string): number | undefined => {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return undefined;
  }
};

export const listDir = (dir: string): string[] => {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
};

export const isFileAsync = async (path: string): Promise<boolean> => {
  const found = await stat(path).catch(() => undefined);
  return !!found?.isFile();
};

export const isFile = (path?: string): boolean => {
  if (!path) return false;
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};

export const isDir = (path?: string): boolean => {
  if (!path) return false;
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

// Lenient UTF-8, so one bad byte reads as a replacement character rather than an unreadable file.
export const readTextSafe = (path?: string): string | undefined => {
  if (!path) return undefined;
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
};

export const readHead = (path: string, bytes = 4000): string => {
  const fd = openSync(path, "r");
  try {
    const buffer = Buffer.alloc(bytes);
    return buffer.subarray(0, readSync(fd, buffer, 0, bytes, 0)).toString("utf8");
  } finally {
    closeSync(fd);
  }
};

export const readJsonRecord = (path: string): Record<string, unknown> | undefined => {
  const value = Json.of(readTextSafe(path));
  return isObject(value) ? value : undefined;
};

export const readFrom = (path: string, from: number): string => {
  try {
    const size = statSync(path).size;
    if (size <= from) return "";
    const buffer = Buffer.alloc(size - from);
    const fd = openSync(path, "r");
    try {
      readSync(fd, buffer, 0, buffer.length, from);
    } finally {
      closeSync(fd);
    }
    return buffer.toString("utf8");
  } catch {
    return "";
  }
};
