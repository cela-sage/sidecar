import { shownFolderOf } from "~~/server/utils/file/tree";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { entryOf } from "~~/server/utils/conversation/list/registry";
import { Worked } from "~~/server/utils/conversation/turn/work";
import type { ConversationFacts } from "~~/shared/types/conversation/status";

export default defineEventHandler((event): ConversationFacts => {
  const key = getRouterParam(event, "key") || "";
  if (!isKey(key)) return {};
  const entry = entryOf(key);
  return { folder: shownFolderOf(key), session: entry?.id ?? Worked.sessionIdOf(key), version: entry?.version };
});
