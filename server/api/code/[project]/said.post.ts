import { QuoteBook } from "~~/server/utils/code/quote";
import { codeRoute } from "~~/server/utils/code/route";
import { CodeTrees } from "~~/server/utils/code/trees";
import { CodeSaidAsk, type CodeSaid } from "~~/shared/types/code";

export default codeRoute({ body: CodeSaidAsk }, ({ body, key }): Promise<CodeSaid[]> =>
  QuoteBook.on({ ...body, tree: CodeTrees.named(key, body.tree) }),
);
