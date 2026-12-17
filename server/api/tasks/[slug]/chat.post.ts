import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketChat } from "~~/server/utils/ticket/chat";
import type { TicketChat as Chat } from "~~/shared/types/ticket";

const Body = z.union([z.object({ text: z.string().trim().min(1) }), z.object({ again: z.literal(true) })]);

export default defineEventHandler(async (event): Promise<Chat> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return "text" in body ? TicketChat.say(file.slug, body.text) : TicketChat.again(file.slug);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
