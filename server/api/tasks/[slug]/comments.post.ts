import z from "zod";
import { Param, ownRoute } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketComments } from "~~/server/utils/ticket/comments";
import { TicketReach } from "~~/server/utils/ticket/reach";
import type { TicketCommented } from "~~/shared/types/ticket";

const Body = z.object({ text: z.string().trim().min(1) });

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body: { text } }): Promise<TicketCommented> => {
  const file = await TaskRoute.task(slug);
  const comments = await TicketComments.add({ given: file.slug, caller: { who: "YOU" }, text });
  return { comments, missed: await TicketReach.tell(file, text) };
});
