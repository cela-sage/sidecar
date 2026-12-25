import { sendWriting } from "~~/server/utils/json-lines";
import { ProjectChief } from "~~/server/utils/project/chief";
import { route } from "~~/server/utils/route";
import type { ChiefLine } from "~~/shared/utils/project";

export default route({ body: ProjectChief.Asked }, ({ body, event }): Promise<void> =>
  sendWriting<ChiefLine>(event, {
    log: "[chief] an ask while a project is set up",
    write: (options) => ProjectChief.hear({ asked: body, ...options }),
  }),
);
