import z from "zod";
import type { GitBlameLine } from "~~/shared/types/git/log";
import { GitTab } from "~~/server/utils/git";
import { GitSha, gitCrewOf, gitRoute } from "~~/server/utils/git/route";

const Query = z.object({ path: z.string().min(1), rev: GitSha.optional() });

export default gitRoute({ query: Query }, ({ cwd, key, query }): Promise<GitBlameLine[]> =>
  GitTab.blame({ crew: gitCrewOf(key), cwd, ...query }),
);
