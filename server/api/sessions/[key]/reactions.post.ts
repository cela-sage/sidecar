import z from "zod";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { UserWords } from "~~/server/utils/conversation/reach/user";
import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { Param, ownRoute } from "~~/server/utils/route";
import type { ChatReacting, ChatReactions } from "~~/shared/types/reaction";

const Body = z.object({
  about: z.object({ quote: z.string().min(1), source: z.string().min(1) }).optional(),
  emoji: z.string().min(1),
  remove: z.boolean().optional(),
  spot: z.string().min(1),
}) satisfies z.ZodType<ChatReacting>;

export default ownRoute({ key: Param, body: Body }, ({ key, body }): ChatReactions => {
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  if (Reactions.write({ ...body, by: "you", key }) && !body.remove) UserWords.reacted(key);
  return Reactions.all(key);
});
