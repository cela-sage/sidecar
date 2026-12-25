import { sendJsonLines } from "~~/server/utils/json-lines";
import { VoiceWriter } from "~~/server/utils/project/voices";
import { route } from "~~/server/utils/route";
import type { VoiceLine } from "~~/shared/utils/project";

export default route({ body: VoiceWriter.Asked }, async ({ body, event }): Promise<void> => {
  await sendJsonLines<VoiceLine>(event, (options) => VoiceWriter.write({ asked: body, ...options }));
});
