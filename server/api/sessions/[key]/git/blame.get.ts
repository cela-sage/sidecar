import z from "zod";
import type { GitBlameLine } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { GitSha, gitConversationOf } from "~~/server/utils/git/route";

const Query = z.object({ path: z.string().min(1), rev: GitSha.optional() });

export default defineEventHandler(async (event): Promise<GitBlameLine[]> => {
  const query = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return Git.blame({ cwd: gitConversationOf(event).cwd, ...query });
});
