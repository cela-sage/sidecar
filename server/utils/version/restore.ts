import { existsSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, normalize } from "node:path";
import { Git } from "../../../lib/git.ts";
import { splitLines } from "../../../lib/text.ts";
import type { RestoreResult } from "../../../shared/types/version.ts";
import { storePath } from "./plan.ts";
import { VersionRead, type VersionAsk } from "./read.ts";
import { VersionStore } from "./store.ts";

type Standing = { turn: number; content: string } | { reason: string };

// Every turn before a file's first version stands on its baseline, so "before turn 1" is restorable.
const standing = ({ index, path, turn }: VersionAsk): Standing => {
  const entry = index.files[path];
  const first = entry?.versions[0];
  if (!entry || !first) return { reason: "no version of this file in the store" };
  const at = (sha: string): string | undefined =>
    VersionStore.contentOf({ key: index.key, sha, file: storePath(path) });
  const version = VersionRead.versionAt({ index, path, turn });
  if (version?.deleted) return { reason: `it was deleted by the end of turn ${version.turn}` };
  const content = at(version?.sha ?? VersionRead.baseOf({ index, path }));
  if (typeof content === "string") return { turn: version?.turn ?? first.turn - 1, content };
  if (version) return { reason: "that turn has no version of this file" };
  return {
    reason:
      entry.baseline === "unknown"
        ? `what it looked like before turn ${first.turn} was never recorded`
        : `it did not exist before turn ${first.turn}`,
  };
};

// Any stored state counts, since an earlier restore leaves the disk off the newest one too, and every restore after it would need force.
const heldTurn = ({ index, path }: Omit<VersionAsk, "turn">): number | undefined => {
  const versions = index.files[path]?.versions ?? [];
  const [first] = versions;
  if (!first) return undefined;
  const tree = VersionStore.treeOf(index.key);
  const blobOf = (sha: string): string => `${sha}:${storePath(path)}`;
  try {
    const disk = Git.readSync(tree, "hash-object", "--", path).trim();
    const kept = versions.filter((one) => !one.deleted);
    const blobs = kept.length ? splitLines(Git.readSync(tree, "rev-parse", ...kept.map(({ sha }) => blobOf(sha)))) : [];
    const held = kept[blobs.findLastIndex((one) => one.trim() === disk)];
    if (held) return held.turn;
    const base = Git.askSync(tree, "rev-parse", "--verify", "-q", blobOf(VersionRead.baseOf({ index, path })));
    return base === disk ? first.turn - 1 : undefined;
  } catch {
    return undefined;
  }
};

/** Writes a file back as it stood after a turn, but never over work the conversation did not write, unless forced. */
export const restoreVersion = ({ index, path, turn, force }: VersionAsk & { force: boolean }): RestoreResult => {
  const refuse = (reason: string, forceable = false): RestoreResult => ({
    path,
    turn,
    restored: false,
    forceable,
    reason,
  });
  if (!isAbsolute(path) || normalize(path) !== path) return refuse("path is not a plain absolute path");
  const target = standing({ index, path, turn });
  if ("reason" in target) return refuse(target.reason);
  if (!existsSync(dirname(path))) return refuse("the parent directory no longer exists");
  const isOnDisk = existsSync(path);
  const was = isOnDisk ? heldTurn({ index, path }) : undefined;
  if (!force && isOnDisk && typeof was !== "number") {
    return refuse("the file on disk holds work this conversation never wrote, so restoring would overwrite it", true);
  }
  writeFileSync(path, target.content);
  return { path, turn: target.turn, restored: true, forceable: false, was: force ? undefined : was };
};
