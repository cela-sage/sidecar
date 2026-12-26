import type { GitTreeRow } from "~~/shared/types/git/tree";
import { FolderNews } from "~~/server/utils/event/news/folder";
import { GitTab } from "~~/server/utils/git";
import { gitCrewOf, gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, async ({ cwd, key }): Promise<GitTreeRow[]> => {
  const trees = await GitTab.trees(cwd, gitCrewOf(key));
  await FolderNews.watch({ key, folders: trees.map((one) => one.path) });
  return trees;
});
