import { CodeEdit } from "~~/server/utils/code/edit";
import { CodeTrees } from "~~/server/utils/code/trees";
import { sendWriting } from "~~/server/utils/json-lines";
import { Param, route } from "~~/server/utils/route";
import { CodeEditAsk, type CodeEditLine } from "~~/shared/types/code";
import { CodeKeys } from "~~/shared/utils/code";

export default route({ body: CodeEditAsk, project: Param }, ({ body, event, project }): Promise<void> => {
  CodeTrees.named(CodeKeys.of(project), body.tree);
  return sendWriting<CodeEditLine>(event, {
    log: "[code] picked lines were not changed",
    write: (options) => CodeEdit.write(body, options),
  });
});
