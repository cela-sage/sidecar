import z from "zod";
import type { GitCommitCard } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { GitSha, gitConversationOf } from "~~/server/utils/git/route";

const Query = z.object({ sha: GitSha });

export default defineEventHandler(async (event): Promise<GitCommitCard> => {
  const { sha } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return Git.commitCard(gitConversationOf(event).cwd, sha);
});
