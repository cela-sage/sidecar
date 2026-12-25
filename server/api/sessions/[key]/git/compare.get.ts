import z from "zod";
import type { GitCompare } from "~~/shared/types/git/branch";
import { GitTab } from "~~/server/utils/git";
import { GitRefName, gitRoute } from "~~/server/utils/git/route";

const Query = z.object({ left: GitRefName, right: GitRefName });

export default gitRoute({ query: Query }, ({ cwd, query }): Promise<GitCompare> => GitTab.compare({ cwd, ...query }));
