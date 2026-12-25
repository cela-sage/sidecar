import { sendJsonLines } from "~~/server/utils/json-lines";
import { ProjectChief } from "~~/server/utils/project/chief";
import { route } from "~~/server/utils/route";
import type { ChiefLine } from "~~/shared/utils/project";

export default route({ body: ProjectChief.Asked }, async ({ body, event }): Promise<void> => {
  await sendJsonLines<ChiefLine>(event, (options) => ProjectChief.hear({ asked: body, ...options }));
});
