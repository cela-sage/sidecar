import { realpathSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { isFile, isInside } from "../../../lib/file.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { FileKind } from "../../../shared/utils/file.ts";
import { ArtifactFile } from "./file.ts";

export interface BesideAt {
  slug: string;
  path: string;
}

const isHidden = (path: string): boolean => path.split(sep).some((part) => part.startsWith("."));

// What a page shows and plays sits in its own folder or under it, never a hidden file nor one a link reaches outside.
const find = async ({ slug, path }: BesideAt): Promise<string | undefined> => {
  const source = await ArtifactFile.demand(slug);
  const folder = dirname(source.path);
  const asked = join(folder, path);
  if (!FileKind.isMedia(asked) || !isInside(folder, asked) || !isFile(asked)) return undefined;
  const root = realpathSync(folder);
  const file = realpathSync(asked);
  if (!isInside(root, file) || isHidden(relative(root, file)) || Sidecar.isPrivate(file)) return undefined;
  return file;
};

export const BesidePage = { find };
