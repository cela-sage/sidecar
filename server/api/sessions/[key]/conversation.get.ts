import z from "zod";
import { conversationOf, type ConversationSlice } from "~~/server/utils/conversation/turn/chat";
import { pageOf, type ConversationPage } from "~~/server/utils/conversation/turn/page";

const Cursor = z.coerce.number().int().positive().optional().catch(undefined);

const Query = z.object({
  since: Cursor,
  before: Cursor,
  page: z.literal("newest").optional().catch(undefined),
});

export default defineEventHandler((event): ConversationSlice | ConversationPage => {
  const key = getRouterParam(event, "key") || "";
  const { since, before, page } = Query.parse(getQuery(event));
  if (page || before) return pageOf({ key, before });
  return conversationOf({ key, since });
});
