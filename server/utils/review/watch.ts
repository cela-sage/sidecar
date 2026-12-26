import { join } from "node:path";
import { isDir, isInside } from "../../../lib/file.ts";
import { realOf } from "../../../lib/sidecar/paths.ts";
import { Watched } from "../file/watch.ts";
import { ReviewKeep } from "./keep/index.ts";
import { ReviewPlaces } from "./place.ts";

export interface ReviewWatch {
  aim: () => Promise<void>;
  stop: () => void;
}

/** Hears a branch switch and another program's save, which reach the disk with no word to Sidecar. */
const of = (key: string, heard: () => void): ReviewWatch => {
  let roots = new Set<string>();
  let shown = new Set<string>();
  let isOver = false;

  const under = (root: string): (() => void) =>
    Watched.under(root, (path) => {
      if (!path || shown.has(join(root, path))) heard();
    });

  const keep = Watched.each((path) => (roots.has(path) ? under(path) : Watched.toward(path, heard)));

  const aim = async (): Promise<void> => {
    const signs = await ReviewPlaces.signsOf(key);
    if (isOver) return;
    const session = ReviewKeep.sessionOf(key);
    const files = Object.entries(session ? ReviewKeep.book(session).files : {});
    const there = files.filter(([, { root }]) => !root || isDir(root));
    roots = new Set(there.flatMap(([, { root }]) => root ?? []));
    shown = new Set([...there.map(([path]) => realOf(path)), ...signs]);
    keep([...roots, ...[...shown].filter((path) => ![...roots].some((root) => isInside(root, path)))]);
  };

  const stop = (): void => {
    isOver = true;
    keep([]);
  };

  return { aim, stop };
};

export const ReviewWatches = { of };
