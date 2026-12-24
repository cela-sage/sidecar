import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketComments } from "~~/server/utils/ticket/comments";
import { TicketReach } from "~~/server/utils/ticket/reach";
import type { TicketCommented } from "~~/shared/types/ticket";

const Body = z.object({ text: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<TicketCommented> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { text } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    const comments = await TicketComments.add({ given: file.slug, caller: { who: "YOU" }, text });
    return { comments, missed: await TicketReach.tell(file, text) };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
