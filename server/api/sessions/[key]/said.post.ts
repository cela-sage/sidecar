import { isKey } from "~~/server/utils/conversation/list/paths";
import { SentMessages } from "~~/server/utils/conversation/turn/message";
import type { MessageTaken } from "~~/shared/types/conversation";

export default defineEventHandler(async (event): Promise<MessageTaken> => {
  const key = getRouterParam(event, "key") || "";
  return isKey(key) ? SentMessages.take(key, await readBody(event)) : {};
});
