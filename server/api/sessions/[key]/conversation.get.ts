import z from "zod";
import { conversationOf, type ConversationSlice } from "~~/server/utils/conversation/turn/chat";
import { pageOf, type ConversationPage } from "~~/server/utils/conversation/turn/page";
import { Param, route } from "~~/server/utils/route";

const Cursor = z.coerce.number().int().positive().optional().catch(undefined);

const Query = z.object({
  before: Cursor,
  page: z.literal("newest").optional().catch(undefined),
});

export default route(
  { key: Param, query: Query },
  ({ key, query: { before, page } }): ConversationSlice | ConversationPage => {
    if (page || before) return pageOf({ key, before });
    return conversationOf({ key });
  },
);
