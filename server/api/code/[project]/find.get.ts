import z from "zod";
import { CodeFind } from "~~/server/utils/code/find";
import { codeRoute } from "~~/server/utils/code/route";
import { CodeTrees } from "~~/server/utils/code/trees";

const Query = z.object({ hasFolders: z.stringbool().optional(), text: z.string(), tree: z.string().min(1) });

export default codeRoute({ query: Query }, ({ key, query: { hasFolders, text, tree } }): Promise<string[]> =>
  CodeFind.of({ hasFolders, text, tree: CodeTrees.named(key, tree) }),
);
