import type { GitView } from "~~/shared/types/git/repo";
import { FolderNews } from "~~/server/utils/event/news/folder";
import { GitTab } from "~~/server/utils/git";
import { gitCrewOf, gitRoute } from "~~/server/utils/git/route";

// Watched before it is read, so a write in between is told of.
export default gitRoute({}, async ({ cwd, key }): Promise<GitView> => {
  await FolderNews.watch({ key, folders: [cwd] });
  return GitTab.view(cwd, gitCrewOf(key));
});
