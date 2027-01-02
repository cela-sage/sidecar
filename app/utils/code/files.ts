import type { CodeFile } from "~~/shared/types/code";

/** A change's files in the order its tree shows them, so the next one is the one below. */
const inOrder = (files: CodeFile[]): CodeFile[] => {
  const byPath = new Map(files.map((one) => [`/${one.path}`, one]));
  const tree = Tree.fromPaths([...byPath.keys()], "/");
  const walk = (dir: string): CodeFile[] =>
    (tree?.children.get(dir) ?? []).flatMap(({ kind, path }) =>
      kind === "dir" ? walk(path) : (byPath.get(path) ?? []),
    );
  return walk("/");
};

export const CodeFiles = { inOrder };
