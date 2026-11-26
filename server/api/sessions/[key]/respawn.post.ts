import { OwnPage } from "~~/server/utils/own-page";
import { Lifecycle } from "~~/server/utils/sessions/lifecycle";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { Moved } from "~~/shared/types/session";

export default defineEventHandler((event): Promise<Moved> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  return Lifecycle.respawn({ key }).catch(TaskRoute.refused);
});
