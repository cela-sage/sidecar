import { basename } from "node:path";
import { sortBy, uniq } from "es-toolkit";
import { ProjectFiles } from "../project/files.ts";

export interface CodeFindAsked {
  hasFolders?: boolean;
  text: string;
  tree: string;
}

const MOST = 30;

const farOf = (path: string, [first = ""]: string[]): number => {
  const name = basename(path);
  if (name.startsWith(first)) return 0;
  return name.includes(first) ? 1 : 2;
};

/** Every folder on the way to a file, each ending in a slash. */
const foldersOf = (paths: string[]): string[] =>
  uniq(paths.flatMap((path) => [...path.matchAll(/\//g)].map(({ index }) => path.slice(0, index + 1))));

const of = async ({ hasFolders, text, tree }: CodeFindAsked): Promise<string[]> => {
  const words = text
    .toLowerCase()
    .split(/[\s/]+/)
    .filter(Boolean);
  if (!words.length) return [];
  const files = await ProjectFiles.every(tree);
  const places = hasFolders ? [...foldersOf(files), ...files] : files;
  const all = places.map((path) => ({ low: path.toLowerCase(), path }));
  const found = all.filter(({ low }) => words.every((one) => low.includes(one)));
  const near = sortBy(found, [({ low }) => farOf(low, words), ({ path }) => path.length, ({ path }) => path]);
  return near.slice(0, MOST).map(({ path }) => path);
};

export const CodeFind = { of };
