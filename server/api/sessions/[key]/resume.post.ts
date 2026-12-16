import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Lifecycle } from "~~/server/utils/conversation/process/lifecycle";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { PresenceChange } from "~~/shared/types/conversation/status";

export default defineEventHandler((event): Promise<PresenceChange> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  return Lifecycle.resume(key).catch(TaskRoute.refused);
});
