import { isKey } from "~~/server/utils/conversation/list/paths";
import { UserWords } from "~~/server/utils/conversation/reach/user";
import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { Param, ownRoute } from "~~/server/utils/route";
import { ChatReacting, type ChatReactions } from "~~/shared/types/reaction";

export default ownRoute({ key: Param, body: ChatReacting }, ({ key, body }): ChatReactions => {
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  if (Reactions.write({ ...body, by: "you", key }) && !body.remove) UserWords.reacted(key);
  return Reactions.all(key);
});
