import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketComments } from "~~/server/utils/ticket/comments";
import type { TicketComment } from "~~/shared/types/ticket";

const Body = z.object({ text: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<TicketComment[]> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { text } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return TicketComments.add(file.slug, text);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
