import { sendWriting } from "~~/server/utils/json-lines";
import { VoiceWriter } from "~~/server/utils/project/voices";
import { route } from "~~/server/utils/route";
import type { VoiceLine } from "~~/shared/utils/project";

export default route({ body: VoiceWriter.Asked }, ({ body, event }): Promise<void> =>
  sendWriting<VoiceLine>(event, {
    log: "[voices] what the leads text while a project is set up",
    write: (options) => VoiceWriter.write({ asked: body, ...options }),
  }),
);
