import z from "zod";
import { CodeRename } from "~~/server/utils/code/branch/rename";
import { codeRoute } from "~~/server/utils/code/route";
import { GitRefName } from "~~/server/utils/git/route";

const Body = z.object({ branch: GitRefName, name: z.string() });

export default codeRoute({ body: Body }, ({ body: { branch, name }, folder, onChange }): Promise<void> =>
  CodeRename.run({ branch, folder, name, onChange }),
);
