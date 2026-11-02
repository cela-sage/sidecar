import { isOwnOrigin } from "~~/server/utils/dock/origin";
import { StopAll } from "~~/server/utils/sessions/stop-all";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { StoppedAll } from "~~/shared/types/session";

export default defineEventHandler((event): Promise<StoppedAll> => {
  if (!isOwnOrigin(getRequestHost(event), getRequestHeader(event, "origin")))
    throw createError({ statusCode: 403, statusMessage: "only the sidecar itself can stop every agent" });
  return StopAll.stop().catch(TaskRoute.refused);
});
