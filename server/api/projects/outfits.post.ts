import { sendWriting } from "~~/server/utils/json-lines";
import { OutfitWriter } from "~~/server/utils/project/outfits";
import { route } from "~~/server/utils/route";
import type { OutfitLine } from "~~/shared/utils/look";

export default route({ body: OutfitWriter.Asked }, ({ body, event }): Promise<void> =>
  sendWriting<OutfitLine>(event, {
    log: "[outfits] what the leads wear while a project is set up",
    write: (options) => OutfitWriter.write({ asked: body, ...options }),
  }),
);
