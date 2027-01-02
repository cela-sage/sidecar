import z from "zod";
import type { GitCommitCard } from "~~/shared/types/git/log";
import { GitTab } from "~~/server/utils/git";
import { GitSha, gitCrewOf, gitRoute } from "~~/server/utils/git/route";

const Query = z.object({ sha: GitSha });

export default gitRoute({ query: Query }, ({ cwd, key, query: { sha } }): Promise<GitCommitCard> =>
  GitTab.commitCard({ crew: gitCrewOf(key), cwd, sha }),
);
