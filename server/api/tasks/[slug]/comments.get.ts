import { Param, route } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketComments } from "~~/server/utils/ticket/comments";
import type { TicketComment } from "~~/shared/types/ticket";

export default route({ slug: Param }, async ({ slug }): Promise<TicketComment[]> => {
  const file = await TaskRoute.task(slug);
  return TicketComments.read(file.slug);
});
