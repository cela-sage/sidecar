import { IconDrawing } from "~~/server/utils/icon/draw";
import { sendJsonLines } from "~~/server/utils/json-lines";
import { route } from "~~/server/utils/route";
import type { IconLine } from "~~/shared/utils/project";

export default route({ body: IconDrawing.Asked }, async ({ body, event }): Promise<void> => {
  await sendJsonLines<IconLine>(event, (options) => IconDrawing.show({ asked: body, ...options }));
});
