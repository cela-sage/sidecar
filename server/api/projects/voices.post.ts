import { sendJsonLines } from "~~/server/utils/json-lines";
import { VoiceWriter } from "~~/server/utils/project/voices";
import type { VoiceLine } from "~~/shared/utils/project";

export default defineEventHandler(async (event): Promise<void> => {
  const asked = await readValidatedBody(event, (raw) => VoiceWriter.Asked.parse(raw));
  await sendJsonLines<VoiceLine>(event, (options) => VoiceWriter.write({ asked, ...options }));
});
