import { isKey } from "~~/server/utils/conversation/list/paths";
import { LiveMods } from "~~/server/utils/conversation/process/mod";
import { LiveTurns } from "~~/server/utils/conversation/turn/live";
import type { LiveHeard } from "~~/shared/types/conversation/turn/live";

export default defineEventHandler(async (event): Promise<LiveHeard> => {
  const key = getRouterParam(event, "key") || "";
  const post = await readValidatedBody(event, (raw) => LiveTurns.Post.parse(raw));
  if (!isKey(key)) return { isWatched: false };
  if (post.isFirst) LiveMods.begin(key);
  LiveTurns.hear(key, post);
  return { isWatched: LiveTurns.isWatched(key) };
});
