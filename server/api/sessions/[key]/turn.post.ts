import { Compaction } from "~~/server/utils/conversation/turn/compaction";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { TurnStates } from "~~/server/utils/conversation/turn/state";

export default defineEventHandler(async (event): Promise<{ heard: boolean }> => {
  const key = getRouterParam(event, "key") || "";
  const told = TurnStates.Post.safeParse(await readBody(event));
  if (!isKey(key) || !told.success) return { heard: false };
  TurnStates.heard(key, told.data);
  if (told.data.ended) Compaction.turnEnded(key);
  return { heard: true };
});
