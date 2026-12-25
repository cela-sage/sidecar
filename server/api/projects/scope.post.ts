import { sendJsonLines } from "~~/server/utils/json-lines";
import { ScopeWriter } from "~~/server/utils/project/proposal/scope";
import { route } from "~~/server/utils/route";
import type { ScopeLine } from "~~/shared/types/project";

export default route({ body: ScopeWriter.Asked }, async ({ body, event }): Promise<void> => {
  await sendJsonLines<ScopeLine>(event, (options) => ScopeWriter.write({ asked: body, ...options }));
});
