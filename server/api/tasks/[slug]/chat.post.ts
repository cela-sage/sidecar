import z from "zod";
import { Param, ownRoute } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketChat } from "~~/server/utils/ticket/chat";
import type { TicketChat as Chat } from "~~/shared/types/ticket";

const Body = z.union([z.object({ text: z.string().trim().min(1) }), z.object({ again: z.literal(true) })]);

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body }): Promise<Chat> => {
  const file = await TaskRoute.task(slug);
  return "text" in body ? TicketChat.say(file.slug, body.text) : TicketChat.again(file.slug);
});
