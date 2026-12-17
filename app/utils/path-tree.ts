import type { TreeEntry } from "~~/shared/types/file";

export interface PathTree {
  root: string;
  children: Map<string, TreeEntry[]>;
}

interface Folder {
  dirs: Map<string, Folder>;
  files: string[];
}

const byName = (a: TreeEntry, b: TreeEntry): number => {
  if (a.kind === b.kind) return a.name.localeCompare(b.name);
  return a.kind === "dir" ? -1 : 1;
};

const onlyDir = (folder: Folder): [string, Folder] | undefined => {
  if (folder.files.length || folder.dirs.size !== 1) return undefined;
  const [entry] = folder.dirs;
  return entry;
};

// JetBrains' commit tree: the shared folder on top, and a folder that only holds one folder merged into it as `a/b`.
const fromPaths = (paths: readonly string[]): PathTree | undefined => {
  if (!paths.length) return undefined;
  const [first = [], ...rest] = paths.map((path) => path.split("/").slice(0, -1));
  let shared = first;
  for (const parts of rest) {
    let n = 0;
    while (n < shared.length && n < parts.length && shared[n] === parts[n]) n++;
    shared = shared.slice(0, n);
  }
  const root = shared.join("/") || "/";
  const top: Folder = { dirs: new Map(), files: [] };
  for (const path of paths) {
    let folder = top;
    for (const part of path.split("/").slice(shared.length, -1)) {
      const next = folder.dirs.get(part) ?? { dirs: new Map(), files: [] };
      folder.dirs.set(part, next);
      folder = next;
    }
    folder.files.push(path);
  }
  const children = new Map<string, TreeEntry[]>();
  const walk = (folder: Folder, at: string): void => {
    const entries: TreeEntry[] = [];
    for (const [first, start] of folder.dirs) {
      let name = first;
      let inner = start;
      for (let only = onlyDir(inner); only; only = onlyDir(inner)) {
        name = `${name}/${only[0]}`;
        inner = only[1];
      }
      const path = `${at === "/" ? "" : at}/${name}`;
      entries.push({ name, path, kind: "dir" });
      walk(inner, path);
    }
    for (const path of folder.files) entries.push({ name: path.slice(path.lastIndexOf("/") + 1), path, kind: "file" });
    children.set(at, entries.sort(byName));
  };
  walk(top, root);
  if (root === "/") return { root, children };
  const cut = root.lastIndexOf("/");
  const parent = root.slice(0, cut) || "/";
  children.set(parent, [{ name: root.slice(cut + 1), path: root, kind: "dir" }]);
  return { root: parent, children };
};

export const Tree = { fromPaths };
