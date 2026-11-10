import { ClaudeRestarts } from "~~/server/utils/claude/restart";
import { OwnPage } from "~~/server/utils/own-page";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { PresenceChange } from "~~/shared/types/session";

export default defineEventHandler((event): Promise<PresenceChange> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  return ClaudeRestarts.now(key).catch(TaskRoute.refused);
});
