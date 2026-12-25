import { Git } from "../../../lib/git.ts";
import type {
  ConversationVersions,
  DiffGap,
  DiffTarget,
  FileDiff,
  FilePair,
  FileVersion,
  VersionContent,
} from "../../../shared/types/version.ts";
import { storePath } from "./plan.ts";
import { VersionStore, type StoreIndex } from "./store.ts";

export interface VersionAsk {
  index: StoreIndex;
  path: string;
  turn: number;
}

export interface RangeAsk extends Omit<VersionAsk, "turn"> {
  from: number;
  to: DiffTarget;
}

type Sides = { left: string; right: string; gap?: undefined } | { gap: DiffGap };

const list = ({ index, path }: { index: StoreIndex; path?: string }): ConversationVersions => ({
  key: index.key,
  turns: index.turns,
  bytes: index.bytes,
  capped: index.capped,
  files: Object.entries(index.files)
    .filter(([one]) => !path || one === path)
    .filter(([, { baseline, skipped, versions }]) => versions.length || skipped || baseline === "unknown")
    .map(([one, { baseline, skipped, versions }]) => ({ path: one, baseline, versions, skipped })),
});

const versionAt = ({ index, path, turn }: VersionAsk): FileVersion | undefined =>
  index.files[path]?.versions.findLast((version) => version.turn <= turn);

const targetOf = ({ index, path, from, to }: RangeAsk): FileVersion | undefined => {
  const versions = index.files[path]?.versions ?? [];
  if (to === "head") return versions.at(-1);
  return to === "next" ? versions.find((one) => one.turn > from) : versionAt({ index, path, turn: to });
};

// An index written before `base` was recorded falls back to the first version's parent.
const baseOf = ({ index, path }: Omit<VersionAsk, "turn">): string => {
  const entry = index.files[path];
  if (entry?.base) return entry.base;
  const [first] = entry?.versions ?? [];
  const parent = first && Git.askSync(VersionStore.treeOf(index.key), "rev-parse", "--verify", "-q", `${first.sha}^`);
  return parent || VersionStore.EMPTY_TREE;
};

const content = ({ index, path, turn }: VersionAsk): VersionContent => {
  const entry = index.files[path];
  const version = versionAt({ index, path, turn });
  if (!version) {
    const unresolved = entry?.baseline === "unknown" ? "unknown-baseline" : "unresolved-target";
    return { path, turn, found: false, reason: entry?.skipped ? "skipped" : unresolved };
  }
  const text = VersionStore.contentOf({ key: index.key, sha: version.sha, file: storePath(path) });
  return typeof text === "string"
    ? { path, turn: version.turn, found: true, content: text }
    : { path, turn: version.turn, found: false, reason: "missing-content" };
};

// Unknown baselines are checked before the missing target, so an empty patch never reads as unchanged.
const sidesOf = (ask: RangeAsk): Sides => {
  const { index, path, from } = ask;
  const entry = index.files[path];
  if (entry?.skipped) return { gap: "skipped" };
  const before = versionAt({ index, path, turn: from });
  if (!before && entry?.baseline === "unknown") return { gap: "unknown-baseline" };
  const after = targetOf(ask);
  if (!after) return { gap: entry?.versions.length ? "unresolved-target" : "missing-content" };
  return { left: before?.sha ?? baseOf(ask), right: after.sha };
};

const diff = (ask: RangeAsk): FileDiff => {
  const { index, path, from, to } = ask;
  const sides = sidesOf(ask);
  if (sides.gap) return { path, from, to, computed: false, reason: sides.gap };
  const between = [sides.left, sides.right, "--", storePath(path)];
  const tree = VersionStore.treeOf(index.key);
  const patch = Git.readSync(tree, "diff", "--no-prefix", ...between);
  const [added, removed] = Git.readSync(tree, "diff", "--numstat", ...between)
    .split("\t")
    .map(Number);
  return { path, from, to, computed: true, patch, added: added || 0, removed: removed || 0 };
};

// Both sides whole, so a page can lay them side by side. One the file is missing from, created or deleted, reads as empty.
const pair = (ask: RangeAsk): FilePair => {
  const { index, path, from, to } = ask;
  const sides = sidesOf(ask);
  if (sides.gap) return { path, from, to, computed: false, reason: sides.gap };
  const at = (sha: string): string => VersionStore.contentOf({ key: index.key, sha, file: storePath(path) }) ?? "";
  return { path, from, to, computed: true, original: at(sides.left), current: at(sides.right) };
};

export const VersionRead = { baseOf, content, diff, list, pair, versionAt };
