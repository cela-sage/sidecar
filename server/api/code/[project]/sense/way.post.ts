import { codeRoute } from "~~/server/utils/code/route";
import { SenseWays } from "~~/server/utils/sense";
import { CodeTrees } from "~~/server/utils/code/trees";
import { CodeSenseAt, type CodeWay } from "~~/shared/types/code";

export default codeRoute({ body: CodeSenseAt }, ({ body, key }): Promise<CodeWay | undefined> =>
  SenseWays.from({ ...body, tree: CodeTrees.named(key, body.tree) }),
);
