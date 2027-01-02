import type { TreeSource } from "~/composables/file/tree";
import type { CodeVersion } from "~/types/code";
import type { CodeAgent } from "~~/shared/types/code";
import type { TreeEntry } from "~~/shared/types/file";
import type { GitChange } from "~~/shared/types/git/change";

export interface CodeMark {
  isYours: boolean;
  path: string;
  version: CodeVersion;
  agent?: CodeAgent;
  from?: string;
}

export interface CodeTreeView {
  marksAt: (entry: Pick<TreeEntry, "path">) => CodeMark[];
  source: TreeSource;
}

const parentOf = (path: string): string => path.slice(0, path.lastIndexOf("/"));

export const useCodeTree = (): CodeTreeView => {
  const { branches, place } = $code();
  const folder = useFolderTree({ key: () => place.key, root: () => branches.opened.path, showIgnored: false });

  const marks = computed(() => {
    const { all, opened } = branches;
    const found = new Map<string, CodeMark>();
    const add = (changes: GitChange[], mark: Omit<CodeMark, "from" | "path">): void => {
      for (const { from, path } of changes) {
        const at = `${opened.root}/${path}`;
        if (!found.has(at)) found.set(at, { ...mark, path, ...filled({ from }) });
      }
    };
    for (const one of [...all.filter(branches.isOpened), ...all.filter((other) => !branches.isOpened(other))]) {
      const isYours = branches.isYours(one);
      const by = { isYours, ...filled({ agent: isYours ? undefined : one.agent }) };
      if (one.tree) add(one.tree.changes, { ...by, version: { kind: "work", tree: one.tree.path } });
      add(one.files, { ...by, version: { kind: "branch", name: one.name } });
    }
    return found;
  });

  const others = computed(() => {
    const { path: root } = branches.opened;
    const children = new Map<string, TreeEntry[]>();
    const put = (entry: TreeEntry): void => {
      const at = parentOf(entry.path);
      const row = children.get(at) ?? [];
      if (row.some((one) => one.path === entry.path)) return;
      children.set(at, [...row, entry]);
      if (at !== root) put({ kind: "dir", name: basename(at), path: at });
    };
    for (const path of marks.value.keys())
      if (path.startsWith(`${root}/`)) put({ kind: "file", name: basename(path), path });
    return children;
  });

  // A folder that only another branch has is never asked for, because the disk has no such folder to list.
  const isElsewhere = (dir: string): boolean => {
    if (dir === branches.opened.path) return false;
    const beside = folder.childrenOf(parentOf(dir));
    return beside ? !beside.some((one) => one.path === dir) : isElsewhere(parentOf(dir));
  };

  const childrenOf = (dir: string): TreeEntry[] | undefined => {
    const here = folder.childrenOf(dir);
    const more = others.value.get(dir) ?? [];
    if (!here && !isElsewhere(dir)) return undefined;
    const held = new Set(here?.map((one) => one.path));
    return [...(here ?? []), ...more.filter((one) => !held.has(one.path))].toSorted(foldersFirst);
  };

  return {
    marksAt: ({ path }) => [marks.value.get(path) ?? []].flat(),
    source: { childrenOf, open: (dir) => !isElsewhere(dir) && folder.open(dir), root: folder.root },
  };
};
