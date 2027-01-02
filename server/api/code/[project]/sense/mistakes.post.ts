import { codeRoute } from "~~/server/utils/code/route";
import { SenseMistakes } from "~~/server/utils/sense";
import { CodeTrees } from "~~/server/utils/code/trees";
import { CodeSenseAsk, type CodeMistake } from "~~/shared/types/code";

export default codeRoute({ body: CodeSenseAsk }, ({ body, key }): Promise<CodeMistake[] | undefined> =>
  SenseMistakes.of({ ...body, tree: CodeTrees.named(key, body.tree) }),
);
