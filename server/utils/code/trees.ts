import { join } from "node:path";
import { createError } from "h3";
import { Projects } from "../../../lib/project/store.ts";
import { CodeKeys } from "../../../shared/utils/code.ts";
import { Status } from "../git/change/status.ts";
import type { GitTreeRef } from "../git/parse.ts";
import { GitPlace } from "../git/place.ts";

export interface CodeCheckout extends GitTreeRef {
  folder: string;
}

export interface CodeCheckouts {
  base: string;
  root: string;
  trees: CodeCheckout[];
}

const seen = new Map<string, string[]>();

const of = async (folder: string): Promise<CodeCheckouts | undefined> => {
  const place = await GitPlace.at(folder);
  if (!place) return undefined;
  const refs = (await Status.treesOf(place.root)).filter((one) => !one.isBare);
  const trees = refs.map((one) => ({ ...one, folder: join(one.path, place.prefix) }));
  seen.set(
    folder,
    trees.map((one) => one.folder),
  );
  return { base: refs[0]?.path ?? place.root, root: place.root, trees };
};

/** The folders a project's Code may read and write: its own, and each checkout of theirs that was listed. */
const rootsOf = (key: string): string[] => {
  const folders = Projects.find(CodeKeys.projectOf(key))?.folders ?? [];
  return folders.flatMap((folder) => [folder, ...(seen.get(folder) ?? [])]);
};

const named = (key: string, tree: string): string => {
  if (!rootsOf(key).includes(tree)) throw createError({ statusCode: 404, statusMessage: "no such checkout" });
  return tree;
};

export const CodeTrees = { named, of, rootsOf };
