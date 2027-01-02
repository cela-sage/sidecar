import z from "zod";
import { CodeRebase } from "~~/server/utils/code/branch/rebase";
import { codeRoute } from "~~/server/utils/code/route";
import { GitRefName } from "~~/server/utils/git/route";

const Body = z.object({ branch: GitRefName });

export default codeRoute({ body: Body }, ({ body: { branch }, folder, onChange }): Promise<void> =>
  CodeRebase.run({ branch, folder, onChange }),
);
