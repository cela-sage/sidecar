import z from "zod";
import { GitScope, type GitDiff } from "~~/shared/types/git/change";
import { GitTab } from "~~/server/utils/git";
import { GitSha, gitRoute } from "~~/server/utils/git/route";

const Query = z.object({
  from: z.string().min(1).optional(),
  path: z.string().min(1),
  rev: GitSha.optional(),
  scope: z.enum(GitScope),
  to: GitSha.optional(),
});

export default gitRoute({ query: Query }, ({ cwd, query }): Promise<GitDiff> => GitTab.diff({ cwd, ...query }));
