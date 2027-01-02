import { Owed, type PlanAsked } from "~~/server/utils/conversation/reach/owed";
import { route, SessionKey } from "~~/server/utils/route";

export default route({ key: SessionKey }, ({ key }): PlanAsked => Owed.plan(key));
