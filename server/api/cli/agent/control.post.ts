import { SessionControl, type Controlled } from "~~/server/utils/conversation/process/control";
import { TaskRoute } from "~~/server/utils/workstream/route";

export default defineEventHandler(async (event): Promise<Controlled> => {
  const ask = await readValidatedBody(event, (raw) => SessionControl.Body.parse(raw ?? {}));
  return await SessionControl.run(ask).catch(TaskRoute.refused);
});
