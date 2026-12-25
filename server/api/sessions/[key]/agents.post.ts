import { Agents } from "~~/server/utils/conversation/turn/agents";
import { route, SessionKey } from "~~/server/utils/route";

export default route({ key: SessionKey, body: Agents.Change }, ({ key, body }): void => Agents.hear(key, body));
