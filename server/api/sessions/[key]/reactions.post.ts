import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { ChatReacting, ChatReactions } from "~~/shared/types/reaction";

const Body = z.object({
  about: z.object({ quote: z.string().min(1), source: z.string().min(1) }).optional(),
  emoji: z.string().min(1),
  remove: z.boolean().optional(),
  spot: z.string().min(1),
}) satisfies z.ZodType<ChatReacting>;

const reacted = async (asked: ChatReacting & { key: string }): Promise<ChatReactions> => {
  Reactions.write({ ...asked, by: "you" });
  return Reactions.all(asked.key);
};

export default defineEventHandler(async (event): Promise<ChatReactions> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await reacted({ ...asked, key }).catch(TaskRoute.refused);
});
