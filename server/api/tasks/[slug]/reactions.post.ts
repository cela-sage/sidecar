import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { Param, ownRoute } from "~~/server/utils/route";
import { TicketReach } from "~~/server/utils/ticket/reach";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { ChatReacting, type ChatReactions } from "~~/shared/types/reaction";
import { TicketKey } from "~~/shared/utils/ticket";

export default ownRoute({ slug: Param, body: ChatReacting }, async ({ slug, body }): Promise<ChatReactions> => {
  const file = await TaskRoute.task(slug);
  const key = TicketKey.keyOf(file.slug);
  if (Reactions.write({ ...body, by: "you", key }) && !body.remove) TicketReach.reacted(file);
  return Reactions.all(key);
});
