import { IconDrawing } from "~~/server/utils/icon/draw";
import { sendJsonLines } from "~~/server/utils/json-lines";
import type { IconLine } from "~~/shared/utils/project";

export default defineEventHandler(async (event): Promise<void> => {
  const asked = await readValidatedBody(event, (raw) => IconDrawing.Asked.parse(raw));
  await sendJsonLines<IconLine>(event, (options) => IconDrawing.show({ asked, ...options }));
});
