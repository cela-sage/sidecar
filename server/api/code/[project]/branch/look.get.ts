import z from "zod";
import type { CodeBranchLook } from "~~/server/utils/code/branch/at";
import { CodeMerging } from "~~/server/utils/code/branch/merge";
import { CodePushing } from "~~/server/utils/code/branch/push";
import { CodeRemoval } from "~~/server/utils/code/branch/remove";
import { codeRoute } from "~~/server/utils/code/route";
import { GitRefName } from "~~/server/utils/git/route";
import { CodeAsk, type CodeOutcome } from "~~/shared/types/code";

const Query = z.object({ branch: GitRefName, what: z.enum(CodeAsk) });

const LOOKS: Record<CodeAsk, (asked: CodeBranchLook) => Promise<CodeOutcome>> = {
  delete: CodeRemoval.look,
  merge: CodeMerging.look,
  push: CodePushing.look,
};

export default codeRoute({ query: Query }, ({ folder, key, query: { branch, what } }): Promise<CodeOutcome> =>
  LOOKS[what]({ branch, folder, key }),
);
