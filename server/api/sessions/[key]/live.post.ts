import { isKey } from "~~/server/utils/conversation/list/paths";
import { LiveMods } from "~~/server/utils/conversation/process/mod";
import { LiveTurns } from "~~/server/utils/conversation/turn/live";
import { OwnWords } from "~~/server/utils/conversation/row/own-words";
import { Param, route } from "~~/server/utils/route";
import { Compacted } from "~~/server/utils/usage/compacted";
import type { LiveHeard } from "~~/shared/types/conversation/turn/live";

export default route({ key: Param, body: LiveTurns.Post }, async ({ key, body }): Promise<LiveHeard> => {
  if (!isKey(key)) return { isWatched: false };
  if (body.isFirst) LiveMods.begin(key);
  Compacted.heard(key, body.entries);
  LiveTurns.hear(key, { ...body, entries: await OwnWords.fill(body) });
  return { isWatched: LiveTurns.isWatched(key) };
});
