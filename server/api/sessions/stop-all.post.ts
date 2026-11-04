import { OwnPage } from "~~/server/utils/own-page";
import { StopAll } from "~~/server/utils/sessions/stop-all";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { StoppedAll } from "~~/shared/types/session";

export default defineEventHandler((event): Promise<StoppedAll> => {
  OwnPage.demand(event);
  return StopAll.stop().catch(TaskRoute.refused);
});
