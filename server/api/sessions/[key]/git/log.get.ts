import z from "zod";
import type { GitLogPage } from "~~/shared/types/git/log";
import { GitTab } from "~~/server/utils/git";
import { GitRefName, gitCrewOf, gitRoute } from "~~/server/utils/git/route";

const Query = z.object({
  author: z.string().min(1).optional(),
  branch: GitRefName.optional(),
  path: z.string().min(1).optional(),
  skip: z.coerce.number().int().min(0).optional(),
  text: z.string().min(1).optional(),
});

export default gitRoute({ query: Query }, ({ cwd, key, query }): Promise<GitLogPage> =>
  GitTab.log({ cwd, filter: query, crew: gitCrewOf(key) }),
);
