import z from "zod";
import { CodeBlames } from "~~/server/utils/code/blame";
import { codeRoute } from "~~/server/utils/code/route";
import { CodeTrees } from "~~/server/utils/code/trees";
import { GitSha, gitCrewOf } from "~~/server/utils/git/route";
import type { CodeBlame } from "~~/shared/types/code";

const Query = z.object({ path: z.string().min(1), rev: GitSha.optional(), tree: z.string().min(1) });

export default codeRoute({ query: Query }, ({ key, query: { path, rev, tree } }): Promise<CodeBlame> =>
  CodeBlames.of({ crew: gitCrewOf(key), path, rev, tree: CodeTrees.named(key, tree) }),
);
