import z from "zod";
import type { GitTreeDetail } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

const Query = z.object({ path: z.string().min(1) });

export default defineEventHandler(async (event): Promise<GitTreeDetail> => {
  const { path } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return Git.treeDetail(gitConversationOf(event).cwd, path);
});
