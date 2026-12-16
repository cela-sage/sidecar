import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Lifecycle } from "~~/server/utils/conversation/process/lifecycle";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Moved } from "~~/shared/types/conversation/status";

export default defineEventHandler((event): Promise<Moved> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  return Lifecycle.respawn({ key }).catch(TaskRoute.refused);
});
