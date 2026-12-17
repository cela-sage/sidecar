import { isKey } from "~~/server/utils/conversation/list/paths";
import { TurnStates } from "~~/server/utils/conversation/turn/state";
import type { TurnState } from "~~/shared/types/board";

export default defineEventHandler((event): TurnState => {
  const key = getRouterParam(event, "key") || "";
  return isKey(key) ? TurnStates.of(key) : { board: [], running: [], usd: 0 };
});
