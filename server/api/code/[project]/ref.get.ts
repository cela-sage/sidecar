import z from "zod";
import { CodeBranches } from "~~/server/utils/code/branches";
import { codeRoute } from "~~/server/utils/code/route";
import { GitRefName } from "~~/server/utils/git/route";
import { CodeRefKind, type CodeBranch } from "~~/shared/types/code";

const Query = z.object({ kind: z.enum(CodeRefKind), name: GitRefName });

export default codeRoute({ query: Query }, ({ folder, key, query }): Promise<CodeBranch | undefined> =>
  CodeBranches.named({ folder, key }, query),
);
