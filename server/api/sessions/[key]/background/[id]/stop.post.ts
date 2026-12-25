import { Background } from "~~/server/utils/conversation/process/background";
import { Param, ownRoute } from "~~/server/utils/route";
import type { StopDone } from "~~/shared/types/conversation/background";

export default ownRoute({ key: Param, id: Param }, ({ key, id }): Promise<StopDone> => Background.stop(key, id));
