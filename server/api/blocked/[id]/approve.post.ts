import { BlockedAsk } from "~~/server/utils/permission/ask";
import { Param, ownRoute } from "~~/server/utils/route";
import type { Delivery } from "~~/shared/types/conversation/status";

export default ownRoute({ id: Param }, ({ id }): Promise<Delivery> => BlockedAsk.approve(id));
