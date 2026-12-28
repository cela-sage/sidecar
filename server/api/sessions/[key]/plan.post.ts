import { Owed } from "~~/server/utils/conversation/reach/owed";
import { route, SessionKey } from "~~/server/utils/route";
import { filled } from "~~/shared/utils/filled";

export default route({ key: SessionKey }, ({ key }): { missing?: string } => filled({ missing: Owed.plan(key) }));
