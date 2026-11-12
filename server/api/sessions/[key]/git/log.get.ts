import z from "zod";
import type { GitLogPage } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { GitRefName, gitConversationOf, gitCrewOf } from "~~/server/utils/git/route";

const Query = z.object({
  author: z.string().min(1).optional(),
  branch: GitRefName.optional(),
  path: z.string().min(1).optional(),
  skip: z.coerce.number().int().min(0).optional(),
  text: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<GitLogPage> => {
  const filter = await getValidatedQuery(event, (raw) => Query.parse(raw));
  const { cwd, key } = gitConversationOf(event);
  return Git.log({ cwd, filter, crew: gitCrewOf(key) });
});
