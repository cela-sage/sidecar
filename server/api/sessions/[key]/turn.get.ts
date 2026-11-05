import { isKey } from "~~/server/utils/sessions/paths";
import { TurnStates } from "~~/server/utils/sessions/turn-state";
import type { TurnState } from "~~/shared/types/turn";

export default defineEventHandler((event): TurnState => {
  const key = getRouterParam(event, "key") || "";
  return isKey(key) ? TurnStates.of(key) : { board: [], running: [], usd: 0 };
});
