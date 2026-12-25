import z from "zod";
import type { GitCommitCard } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { GitSha, gitRoute } from "~~/server/utils/git/route";

const Query = z.object({ sha: GitSha });

export default gitRoute({ query: Query }, ({ cwd, query: { sha } }): Promise<GitCommitCard> =>
  Git.commitCard(cwd, sha),
);
