import { Lifecycle } from "~~/server/utils/conversation/process/lifecycle";
import { Param, ownRoute } from "~~/server/utils/route";
import type { Delivery } from "~~/shared/types/conversation/status";

export default ownRoute({ key: Param }, ({ key }): Promise<Delivery> => Lifecycle.stop(key));
