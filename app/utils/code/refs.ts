import type { CodeBranch, CodeRef, CodeRefKind } from "~~/shared/types/code";

/** A branch or a tag, or the folder that branches with one prefix stand in. */
export interface CodeRefRow {
  depth: number;
  id: string;
  name: string;
  isOpen?: boolean;
  ref?: CodeRef;
}

/** `all` is how many there are where only the newest show. */
export interface CodeRefPart {
  kind: CodeRefKind | "worktree";
  name: string;
  rows: CodeRefRow[];
  all?: number;
}

/** `held` is what stands in a worktree, the user's own first. */
export interface CodeRefsAsked {
  folds: string[];
  held: CodeBranch[];
  refs: CodeRef[];
  words: string;
  main?: string;
}

const NAMES: Record<CodeRefPart["kind"], string> = {
  local: "Local",
  remote: "Remote",
  tag: "Tags",
  worktree: "Worktrees",
};
const TAGS_SHOWN = 12;
const ALL_TAGS = "tag:";

const treeOf = (refs: CodeRef[], isOpen: (id: string) => boolean): CodeRefRow[] => {
  const tree = Tree.fromPaths(
    refs.map(({ name }) => `/${name}`),
    "/",
  );
  const byPath = new Map(refs.map((one) => [`/${one.name}`, one]));
  const [{ kind } = { kind: "local" }] = refs;
  const walk = (dir: string, depth: number): CodeRefRow[] =>
    (tree?.children.get(dir) ?? []).flatMap(({ name, path, ...entry }): CodeRefRow[] => {
      const id = `${kind}:${path}`;
      if (entry.kind === "file") return [{ depth, id, name, ...filled({ ref: byPath.get(path) }) }];
      const isShown = isOpen(id);
      return [{ depth, id: `${id}/`, isOpen: isShown, name }, ...(isShown ? walk(path, depth + 1) : [])];
    });
  return walk("/", 0);
};

/** One that builds on another stands under it. */
const heldRows = (held: CodeBranch[]): CodeRefRow[] => {
  const names = new Set(held.map((one) => one.name));
  const under = (base: string | undefined, depth: number): CodeRefRow[] =>
    held
      .filter((one) => (one.base && names.has(one.base) ? one.base : undefined) === base)
      .flatMap(({ name }) => [
        { depth, id: `worktree:/${name}`, name, ref: { kind: "local", name } },
        ...under(name, depth + 1),
      ]);
  return under(undefined, 0);
};

const flatOf = (refs: CodeRef[]): CodeRefRow[] =>
  refs.map((ref) => ({ depth: 0, id: `${ref.kind}:/${ref.name}`, name: ref.name, ref }));

/** Folders of branches start open and the remote's start shut, and a search opens every one that holds a match. */
const partsOf = ({ folds, held, main, refs, words }: CodeRefsAsked): CodeRefPart[] => {
  const asked = words.trim().toLowerCase();
  const isFound = ({ name }: { name: string }): boolean => name.toLowerCase().includes(asked);
  const names = new Set(held.map((one) => one.name));
  const found = refs.filter((one) => isFound(one) && !(one.kind === "local" && names.has(one.name)));
  const turned = new Set(folds);
  const of = (kind: CodeRefKind): CodeRef[] => found.filter((one) => one.kind === kind);
  const isOpen = (id: string): boolean => !!asked || id.startsWith("remote:") === turned.has(`${id}/`);
  const local = of("local");
  const tags = of("tag");
  const areAll = !!asked || turned.has(ALL_TAGS) || tags.length <= TAGS_SHOWN + 1;
  const parts: CodeRefPart[] = [
    { kind: "worktree", name: NAMES.worktree, rows: heldRows(held.filter(isFound)) },
    {
      kind: "local",
      name: NAMES.local,
      rows: [
        ...flatOf(local.filter((one) => one.name === main)),
        ...treeOf(
          local.filter((one) => one.name !== main),
          isOpen,
        ),
      ],
    },
    { kind: "remote", name: NAMES.remote, rows: treeOf(of("remote"), isOpen) },
    {
      kind: "tag",
      name: NAMES.tag,
      rows: flatOf(areAll ? tags : tags.slice(0, TAGS_SHOWN)),
      ...(areAll ? {} : { all: tags.length }),
    },
  ];
  return parts.filter((one) => one.rows.length);
};

const isSame = (one: CodeRef, other?: CodeRef): boolean => one.kind === other?.kind && one.name === other.name;

export const CodeRefList = { ALL_TAGS, isSame, partsOf };
