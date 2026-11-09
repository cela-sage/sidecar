import z from "zod";
import { GitScope, type GitDiff } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

const Query = z.object({
  from: z.string().min(1).optional(),
  path: z.string().min(1),
  rev: z
    .string()
    .regex(/^[0-9a-f]{7,64}$/)
    .optional(),
  scope: z.enum(GitScope),
});

export default defineEventHandler(async (event): Promise<GitDiff> => {
  const query = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return Git.diff({ cwd: gitConversationOf(event).cwd, ...query });
});
