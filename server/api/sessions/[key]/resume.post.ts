import { Lifecycle } from "~~/server/utils/conversation/process/lifecycle";
import { Param, ownRoute } from "~~/server/utils/route";
import type { PresenceChange } from "~~/shared/types/conversation/status";

export default ownRoute({ key: Param }, ({ key }): Promise<PresenceChange> => Lifecycle.resume(key));
