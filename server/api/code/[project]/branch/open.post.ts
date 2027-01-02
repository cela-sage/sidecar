import z from "zod";
import { CodeOpening } from "~~/server/utils/code/branch/open";
import { codeRoute } from "~~/server/utils/code/route";
import { GitRefName } from "~~/server/utils/git/route";

const Body = z.object({ kind: z.enum(["local", "remote"]), name: GitRefName });

export default codeRoute({ body: Body }, ({ body: { kind, name }, folder, key, onChange }): Promise<string> =>
  CodeOpening.run({ folder, key, kind, name, onChange }),
);
