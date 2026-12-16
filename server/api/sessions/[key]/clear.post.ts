import { Lifecycle } from "~~/server/utils/conversation/process/lifecycle";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Moved } from "~~/shared/types/conversation/status";

export default defineEventHandler((event): Promise<Moved> => {
  const key = getRouterParam(event, "key") || "";
  return Lifecycle.clear(key).catch(TaskRoute.refused);
});
