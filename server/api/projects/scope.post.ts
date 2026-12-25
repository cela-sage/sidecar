import { sendWriting } from "~~/server/utils/json-lines";
import { ScopeWriter } from "~~/server/utils/project/proposal/scope";
import { route } from "~~/server/utils/route";
import type { ScopeLine } from "~~/shared/types/project";

export default route({ body: ScopeWriter.Asked }, ({ body, event }): Promise<void> =>
  sendWriting<ScopeLine>(event, {
    log: `[scope] ${body.name}`,
    write: (options) => ScopeWriter.write({ asked: body, ...options }),
  }),
);
