import { isKey } from "~~/server/utils/conversation/list/paths";
import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import type { ChatReactions } from "~~/shared/types/reaction";

export default defineEventHandler((event): ChatReactions => {
  const key = getRouterParam(event, "key") || "";
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  return Reactions.all(key);
});
