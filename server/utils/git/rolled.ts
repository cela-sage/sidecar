import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import type { GitRolled } from "../../../shared/types/git.ts";
import { readTextSafe } from "../../../lib/files.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";

const Kept = z.object({
  id: z.string(),
  label: z.string(),
  files: z.array(
    z.object({
      path: z.string(),
      text: z.string().optional(),
      index: z.object({ mode: z.string(), sha: z.string() }).optional(),
      afterHash: z.string().optional(),
    }),
  ),
});

export type GitKept = z.infer<typeof Kept>;

const hashOf = (text: string): string => createHash("sha1").update(text).digest("hex");

const folderOf = (root: string): string => join(Sidecar.home(), "rollbacks", hashOf(root));

const fileOf = (root: string, id: string): string => join(folderOf(root), `${id}.json`);

const namesOf = (root: string): string[] => {
  try {
    return readdirSync(folderOf(root)).sort();
  } catch {
    return [];
  }
};

const newestOf = (root: string): GitKept | undefined => {
  const name = namesOf(root).at(-1);
  if (!name) return undefined;
  const raw = readTextSafe(join(folderOf(root), name));
  return raw ? Kept.parse(JSON.parse(raw)) : undefined;
};

const keep = (root: string, kept: GitKept): void => {
  mkdirSync(folderOf(root), { recursive: true });
  writeFileSync(fileOf(root, kept.id), JSON.stringify(kept));
};

const drop = (root: string, id: string): void => rmSync(fileOf(root, id), { force: true });

const latestOf = (root: string): GitRolled | undefined => {
  const kept = newestOf(root);
  return kept && { id: kept.id, label: kept.label };
};

export const Rolled = { drop, hashOf, keep, latestOf, newestOf };
