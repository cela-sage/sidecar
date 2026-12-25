import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { Param, route } from "~~/server/utils/route";
import type { ChatReactions } from "~~/shared/types/reaction";
import { TicketKey } from "~~/shared/utils/ticket";

export default route({ slug: Param }, ({ slug }): ChatReactions => Reactions.all(TicketKey.keyOf(slug)));
