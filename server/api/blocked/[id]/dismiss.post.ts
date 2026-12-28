import { BlockedAsk } from "~~/server/utils/permission/ask";
import { Param, ownRoute } from "~~/server/utils/route";

export default ownRoute({ id: Param }, ({ id }): Promise<void> => BlockedAsk.dismiss(id));
