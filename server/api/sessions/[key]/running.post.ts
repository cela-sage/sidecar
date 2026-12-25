import { TurnBus } from "~~/server/utils/conversation/turn/bus";
import { route, SessionKey } from "~~/server/utils/route";

export default route({ key: SessionKey, body: TurnBus.Edge }, ({ key, body }): void => TurnBus.edge(key, body));
