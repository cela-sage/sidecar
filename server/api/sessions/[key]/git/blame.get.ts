import z from "zod";
import type { GitBlameLine } from "~~/shared/types/git/log";
import { GitTab } from "~~/server/utils/git";
import { GitSha, gitRoute } from "~~/server/utils/git/route";

const Query = z.object({ path: z.string().min(1), rev: GitSha.optional() });

export default gitRoute({ query: Query }, ({ cwd, query }): Promise<GitBlameLine[]> => GitTab.blame({ cwd, ...query }));
