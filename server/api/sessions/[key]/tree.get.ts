import type { TreeListing } from "~~/shared/types/file";
import { cwdOf, listingOf } from "~~/server/utils/file/tree";

// Rooted at the conversation's working directory, so a listing can never wander outside it.
export default defineEventHandler(async (event): Promise<TreeListing | undefined> => {
  const root = cwdOf(getRouterParam(event, "key") || "");
  if (!root) return undefined;
  const query = getQuery(event);
  return listingOf({ root, dir: String(query.dir ?? root), showIgnored: query.ignored === "1" });
});
