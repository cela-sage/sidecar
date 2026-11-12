import z from "zod";
import { OwnPage } from "~~/server/utils/own-page";
import { TaskRoute } from "~~/server/utils/tasks/route";
import { TicketChat } from "~~/server/utils/ticket/chat";
import type { TicketChat as Chat } from "~~/shared/types/ticket";

const Body = z.object({ text: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<Chat> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { text } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return TicketChat.say(file.slug, text);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
