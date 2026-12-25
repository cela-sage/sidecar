import { LookPicks } from "~~/server/utils/look/picks";
import { ownRoute, SessionKey } from "~~/server/utils/route";

export default ownRoute({ key: SessionKey }, ({ key }): void => LookPicks.more(key));
