import { readdir } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import type { TreeEntry, TreeListing } from "../../../shared/types/file.ts";
import { isInside } from "../../../lib/file.ts";
import { Exec } from "../git/exec.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { liveEntries, type RegistryEntry } from "../conversation/list/registry.ts";
import { ProjectHome } from "../project/home.ts";
import { cwdFromSlug } from "../conversation/list/slug.ts";
import { identityOf, transcriptOf } from "../conversation/list/transcripts.ts";

export interface ListingOptions {
  root: string;
  dir: string;
  showIgnored: boolean;
}

// The live process knows its cwd first; an ended conversation still has its transcript's.
export const cwdOf = (key: string, entries: RegistryEntry[] = liveEntries()): string | undefined => {
  const live = entries.find((entry) => keyOf(entry.id) === key)?.cwd;
  if (live) return live;
  const ref = transcriptOf(key);
  return ref ? identityOf(ref).cwd || cwdFromSlug(ref.slug) : undefined;
};

/** The folder the user knows the conversation by, whose files and branch it shows. */
export const shownFolderOf = (key: string): string | undefined => {
  const cwd = cwdOf(key);
  return cwd && ProjectHome.shownFor(cwd);
};

// Git decides what is ignored, so nested .gitignore files, excludes and tracked exceptions all hold.
const ignoredOf = async (root: string, candidates: string[]): Promise<Set<string>> => {
  if (!candidates.length) return new Set();
  const { isOk, stdout } = await Exec.ask({
    args: ["-C", root, "check-ignore", "--stdin", "-z"],
    input: candidates.join("\0"),
    timeoutMs: 4000,
  });
  return new Set(isOk ? stdout.split("\0").filter(Boolean) : []);
};

export const listingOf = async ({ root, dir, showIgnored }: ListingOptions): Promise<TreeListing | undefined> => {
  const at = resolve(root, dir);
  if (!isInside(root, at)) return undefined;
  const read = await readdir(at, { withFileTypes: true }).catch(() => undefined);
  if (!read) return undefined;
  const names = read.filter((one) => one.name !== ".git").map((one) => ({ name: one.name, isDir: one.isDirectory() }));
  const relativeOf = (name: string, isDir: boolean): string => relative(root, join(at, name)) + (isDir ? "/" : "");
  const ignored = await ignoredOf(
    root,
    names.map((one) => relativeOf(one.name, one.isDir)),
  );
  const entries: TreeEntry[] = names
    .map((one) => ({
      name: one.name,
      path: join(at, one.name),
      kind: one.isDir ? ("dir" as const) : ("file" as const),
      ...(ignored.has(relativeOf(one.name, one.isDir)) ? { ignored: true as const } : {}),
    }))
    .filter((entry) => showIgnored || !entry.ignored)
    .sort((a, b) => {
      if (a.kind === b.kind) return a.name.localeCompare(b.name);
      return a.kind === "dir" ? -1 : 1;
    });
  return { root, dir: at, entries };
};
