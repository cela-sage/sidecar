import { Param, route } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketChat } from "~~/server/utils/ticket/chat";
import type { TicketChat as Chat } from "~~/shared/types/ticket";

export default route({ slug: Param }, async ({ slug }): Promise<Chat> => {
  const file = await TaskRoute.task(slug);
  return TicketChat.read(file.slug);
});
