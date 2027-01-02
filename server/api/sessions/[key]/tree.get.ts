import { maxBy } from "es-toolkit";
import z from "zod";
import { isInside } from "~~/lib/file";
import type { TreeListing } from "~~/shared/types/file";
import { FolderNews } from "~~/server/utils/event/news/folder";
import { FileRoots } from "~~/server/utils/file/root";
import { listingOf } from "~~/server/utils/file/tree";
import { Param, route } from "~~/server/utils/route";

const Query = z.object({ dir: z.string().optional(), ignored: z.string().optional() });

// Rooted at a folder of whoever asks, so a listing can never wander outside it.
export default route({ key: Param, query: Query }, async ({ key, query }): Promise<TreeListing | undefined> => {
  const roots = FileRoots.of(key);
  const { dir } = query;
  const root = dir
    ? maxBy(
        roots.filter((one) => isInside(one, dir)),
        (one) => one.length,
      )
    : roots[0];
  if (!root) return undefined;
  await FolderNews.watch({ key, folders: [root] });
  return listingOf({ root, dir: dir ?? root, showIgnored: query.ignored === "1" });
});
