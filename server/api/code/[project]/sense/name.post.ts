import { codeRoute } from "~~/server/utils/code/route";
import { SenseNames } from "~~/server/utils/sense";
import { CodeTrees } from "~~/server/utils/code/trees";
import { CodeSenseAt, type CodeName } from "~~/shared/types/code";

export default codeRoute({ body: CodeSenseAt }, ({ body, key }): Promise<CodeName | undefined> =>
  SenseNames.at({ ...body, tree: CodeTrees.named(key, body.tree) }),
);
