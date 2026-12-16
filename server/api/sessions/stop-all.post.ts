import { OwnPage } from "~~/server/utils/artifact/own-page";
import { StopAll } from "~~/server/utils/conversation/process/stop-all";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { StoppedAll } from "~~/shared/types/conversation/status";

export default defineEventHandler((event): Promise<StoppedAll> => {
  OwnPage.demand(event);
  return StopAll.stop().catch(TaskRoute.refused);
});
