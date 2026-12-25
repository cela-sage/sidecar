import { isKey } from "~~/server/utils/conversation/list/paths";
import { LiveMods } from "~~/server/utils/conversation/process/mod";
import { LiveTurns } from "~~/server/utils/conversation/turn/live";
import { Param, route } from "~~/server/utils/route";
import type { LiveHeard } from "~~/shared/types/conversation/turn/live";

export default route({ key: Param, body: LiveTurns.Post }, ({ key, body }): LiveHeard => {
  if (!isKey(key)) return { isWatched: false };
  if (body.isFirst) LiveMods.begin(key);
  LiveTurns.hear(key, body);
  return { isWatched: LiveTurns.isWatched(key) };
});
