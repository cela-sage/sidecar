import { Memories } from "~~/server/utils/person/memory";
import { route, SessionKey } from "~~/server/utils/route";

export default route({ key: SessionKey }, ({ key }) => Memories.of(key));
