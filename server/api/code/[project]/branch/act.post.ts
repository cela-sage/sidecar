import z from "zod";
import type { CodeBranchSure } from "~~/server/utils/code/branch/at";
import { CodeMerging } from "~~/server/utils/code/branch/merge";
import { CodePushing } from "~~/server/utils/code/branch/push";
import { CodeRemoval } from "~~/server/utils/code/branch/remove";
import { codeRoute } from "~~/server/utils/code/route";
import { GitRefName, GitSha } from "~~/server/utils/git/route";
import { CodeAsk } from "~~/shared/types/code";

const Body = z.object({ branch: GitRefName, sha: GitSha, what: z.enum(CodeAsk) });

const ACTS: Record<CodeAsk, (asked: CodeBranchSure) => Promise<void>> = {
  delete: CodeRemoval.run,
  merge: CodeMerging.run,
  push: CodePushing.run,
};

export default codeRoute({ body: Body }, ({ body: { branch, sha, what }, folder, onChange }): Promise<void> =>
  ACTS[what]({ branch, folder, onChange, sha }),
);
