import { Owed } from "~~/server/utils/conversation/reach/owed";
import { route, SessionKey } from "~~/server/utils/route";

export default route({ key: SessionKey, body: Owed.Words }, ({ key, body }): void => Owed.owe(key, body));
