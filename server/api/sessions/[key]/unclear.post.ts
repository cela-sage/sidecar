import z from "zod";
import { Lifecycle } from "~~/server/utils/conversation/process/lifecycle";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Moved } from "~~/shared/types/conversation/status";

const Body = z.object({ back: z.string().refine(isKey) });

export default defineEventHandler(async (event): Promise<Moved> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  const body = Body.safeParse(await readBody(event));
  if (!body.success) throw createError({ statusCode: 400, statusMessage: "back must be the key it was cleared from" });
  return Lifecycle.unclear({ key, back: body.data.back }).catch(TaskRoute.refused);
});
