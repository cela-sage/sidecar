import z from "zod";
import { CodeMerging } from "~~/server/utils/code/merge";
import { codeRoute } from "~~/server/utils/code/route";
import { GitRefName } from "~~/server/utils/git/route";

const Body = z.object({ branch: GitRefName });

export default codeRoute({ body: Body }, ({ body: { branch }, folder, onChange }): Promise<void> =>
  CodeMerging.run({ branch, folder, onChange }),
);
