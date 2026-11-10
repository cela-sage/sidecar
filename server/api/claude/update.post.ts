import { ClaudeUpdate } from "~~/server/utils/claude/update";
import { OwnPage } from "~~/server/utils/own-page";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { ClaudeState } from "~~/shared/types/claude";

export default defineEventHandler((event): ClaudeState => {
  OwnPage.demand(event);
  try {
    return ClaudeUpdate.run();
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
