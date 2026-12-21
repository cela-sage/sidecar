import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketComments } from "~~/server/utils/ticket/comments";
import { CommentKind, type TicketComment } from "~~/shared/types/ticket";

const Body = z.object({
  text: z.string().trim().min(1),
  kind: z.enum(CommentKind).optional(),
});

export default defineEventHandler(async (event): Promise<TicketComment[]> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { text, kind } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return await TicketComments.add({ given: file.slug, caller: { who: "YOU" }, text, ...(kind ? { kind } : {}) });
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
