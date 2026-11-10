import z from "zod";
import type { GitCompare } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { GitRefName, gitConversationOf } from "~~/server/utils/git/route";

const Query = z.object({ left: GitRefName, right: GitRefName });

export default defineEventHandler(async (event): Promise<GitCompare> => {
  const query = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return Git.compare({ cwd: gitConversationOf(event).cwd, ...query });
});
