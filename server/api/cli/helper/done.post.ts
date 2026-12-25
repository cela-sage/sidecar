import z from "zod";
import { HelperWork } from "~~/server/utils/helper/work";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Helper } from "~~/shared/types/helper";

const Body = z.object({ session: z.string(), result: z.string().trim().min(1).optional() });

export default defineEventHandler(async (event): Promise<Helper> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await HelperWork.done(asked).catch(TaskRoute.refused);
});
