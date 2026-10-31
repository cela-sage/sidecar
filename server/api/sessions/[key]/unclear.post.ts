import z from "zod";
import { Lifecycle } from "~~/server/utils/sessions/lifecycle";
import { isKey } from "~~/server/utils/sessions/paths";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { Moved } from "~~/shared/types/session";

const Body = z.object({ back: z.string().refine(isKey) });

export default defineEventHandler(async (event): Promise<Moved> => {
  const key = getRouterParam(event, "key") || "";
  const body = Body.safeParse(await readBody(event));
  if (!body.success) throw createError({ statusCode: 400, statusMessage: "back must be the key it was cleared from" });
  return Lifecycle.unclear({ key, back: body.data.back }).catch(TaskRoute.refused);
});
