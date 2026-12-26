import { TurnStates } from "~~/server/utils/conversation/turn/state";
import { Param, route } from "~~/server/utils/route";
import type { TurnState } from "~~/shared/types/board";

export default route({ key: Param }, ({ key }): TurnState => TurnStates.of(key));
