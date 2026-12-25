import { Blocked } from "~~/server/utils/permission/blocked";
import { Param, ownRoute } from "~~/server/utils/route";
import type { Delivery } from "~~/shared/types/conversation/status";

export default ownRoute({ id: Param }, ({ id }): Promise<Delivery> => Blocked.approve(id));
