import { CodeBranches } from "~~/server/utils/code/branches";
import { codeRoute } from "~~/server/utils/code/route";
import { FolderNews } from "~~/server/utils/event/news/folder";
import { gitCrewOf } from "~~/server/utils/git/route";
import type { CodeView } from "~~/shared/types/code";

export default codeRoute({}, async ({ folder, key }): Promise<CodeView> => {
  await FolderNews.watch({ folders: [folder], key });
  const view = await CodeBranches.of({ crew: gitCrewOf(key), folder });
  await FolderNews.watch({ folders: view.branches.flatMap(({ tree }) => tree?.path ?? []), key });
  return view;
});
