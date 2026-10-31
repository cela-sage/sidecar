import { Lifecycle } from "~~/server/utils/sessions/lifecycle";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { PresenceChange } from "~~/shared/types/session";

export default defineEventHandler((event): Promise<PresenceChange> => {
  const key = getRouterParam(event, "key") || "";
  return Lifecycle.resume(key).catch(TaskRoute.refused);
});
