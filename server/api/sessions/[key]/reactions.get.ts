import { isKey } from "~~/server/utils/conversation/list/paths";
import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { Param, route } from "~~/server/utils/route";
import type { ChatReactions } from "~~/shared/types/reaction";

export default route({ key: Param }, ({ key }): ChatReactions => {
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  return Reactions.all(key);
});
