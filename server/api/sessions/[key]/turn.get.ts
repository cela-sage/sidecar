import { isKey } from "~~/server/utils/conversation/list/paths";
import { TurnStates } from "~~/server/utils/conversation/turn/state";
import { Param, route } from "~~/server/utils/route";
import type { TurnState } from "~~/shared/types/board";

export default route({ key: Param }, ({ key }): TurnState =>
  isKey(key) ? TurnStates.of(key) : { board: [], running: [], usd: 0 },
);
