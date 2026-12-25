import z from "zod";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { Param, ownRoute } from "~~/server/utils/route";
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

export default ownRoute({ key: Param, body: Body }, ({ key, body }): Promise<ChatReactions> => {
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  return reacted({ ...body, key });
});
