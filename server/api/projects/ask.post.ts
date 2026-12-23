import { sendJsonLines } from "~~/server/utils/json-lines";
import { ProjectChief } from "~~/server/utils/project/chief";
import type { ChiefLine } from "~~/shared/utils/project";

export default defineEventHandler(async (event): Promise<void> => {
  const asked = await readValidatedBody(event, (raw) => ProjectChief.Asked.parse(raw));
  await sendJsonLines<ChiefLine>(event, (options) => ProjectChief.hear({ asked, ...options }));
});
