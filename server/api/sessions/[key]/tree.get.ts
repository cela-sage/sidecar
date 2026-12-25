import z from "zod";
import type { TreeListing } from "~~/shared/types/file";
import { shownFolderOf, listingOf } from "~~/server/utils/file/tree";
import { Param, route } from "~~/server/utils/route";

const Query = z.object({ dir: z.string().optional(), ignored: z.string().optional() });

// Rooted at the conversation's working directory, so a listing can never wander outside it.
export default route({ key: Param, query: Query }, async ({ key, query }): Promise<TreeListing | undefined> => {
  const root = shownFolderOf(key);
  if (!root) return undefined;
  return listingOf({ root, dir: query.dir ?? root, showIgnored: query.ignored === "1" });
});
