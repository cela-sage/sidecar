import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketChat } from "~~/server/utils/ticket/chat";
import type { TicketChat as Chat } from "~~/shared/types/ticket";

export default defineEventHandler(async (event): Promise<Chat> => {
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  try {
    return TicketChat.read(file.slug);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
