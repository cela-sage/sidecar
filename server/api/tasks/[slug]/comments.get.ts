import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketComments } from "~~/server/utils/ticket/comments";
import type { TicketComment } from "~~/shared/types/ticket";

export default defineEventHandler(async (event): Promise<TicketComment[]> => {
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  try {
    return TicketComments.read(file.slug);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
