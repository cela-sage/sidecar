import z from "zod";
import { HelperStarts } from "~~/server/utils/helper/start";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Helper } from "~~/shared/types/helper";

const Body = z.object({ session: z.string(), title: z.string().trim().min(1), brief: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<Helper> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await HelperStarts.byChief(asked).catch(TaskRoute.refused);
});
