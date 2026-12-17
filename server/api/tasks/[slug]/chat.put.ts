import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketChat } from "~~/server/utils/ticket/chat";
import type { TicketChat as Chat } from "~~/shared/types/ticket";

const Body = z.object({
  model: z.string().trim().min(1),
  effort: z
    .string()
    .refine((level) => !!SessionModels.effortOf(level))
    .optional(),
});

export default defineEventHandler(async (event): Promise<Chat> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const picked = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return TicketChat.choose(file.slug, picked);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
