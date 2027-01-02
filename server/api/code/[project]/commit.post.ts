import z from "zod";
import { CodeCommit } from "~~/server/utils/code/commit";
import { CodeTrees } from "~~/server/utils/code/trees";
import { codeRoute } from "~~/server/utils/code/route";
import { CodeCommitFile } from "~~/shared/types/code";
import type { GitLanding } from "~~/shared/types/git/plan";

const Body = z.object({
  files: z.array(CodeCommitFile).min(1),
  sha: z.string(),
  tree: z.string().min(1),
  words: z.string(),
});

export default codeRoute({ body: Body }, ({ body, key, onChange, signal }): Promise<GitLanding> => {
  const { tree, ...asked } = body;
  return CodeCommit.make({ ...asked, cwd: CodeTrees.named(key, tree), onChange, signal });
});
