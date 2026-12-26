import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { stemOf } from "./file.ts";

const realPath = (path: string): string => {
  try {
    return realpathSync.native(path);
  } catch {
    return path;
  }
};

// Hashed on the real path, native so case settles too, so a symlink or another case of its name is one document; the hash keeps two README.md apart.
export const documentSlug = (path: string): string => {
  const real = realPath(path);
  const stem = stemOf(real).replace(/[^a-zA-Z0-9._-]+/g, "-");
  return `${stem}--${createHash("sha1").update(real).digest("hex").slice(0, 6)}`;
};
