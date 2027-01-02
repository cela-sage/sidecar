import z from "zod";
import { CodeChanges } from "~~/server/utils/code/change";
import { GitSha, gitRoute } from "~~/server/utils/git/route";
import type { CodeChange } from "~~/shared/types/code";

const Query = z.object({ rev: GitSha.optional(), to: GitSha.optional() });

export default gitRoute({ query: Query }, ({ cwd, query: { rev, to } }): Promise<CodeChange> =>
  CodeChanges.of(cwd, to ? { rev, to } : undefined),
);
