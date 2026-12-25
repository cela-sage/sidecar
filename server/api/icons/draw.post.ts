import { IconDrawing } from "~~/server/utils/icon/draw";
import { sendWriting } from "~~/server/utils/json-lines";
import { route } from "~~/server/utils/route";
import type { IconLine } from "~~/shared/utils/project";

export default route({ body: IconDrawing.Asked }, ({ body, event }): Promise<void> =>
  sendWriting<IconLine>(event, {
    log: "[icon] a drawing",
    write: (options) => IconDrawing.show({ asked: body, ...options }),
  }),
);
