import { StopAll } from "~~/server/utils/conversation/process/stop-all";
import { ownRoute } from "~~/server/utils/route";
import type { StoppedAll } from "~~/shared/types/conversation/status";

export default ownRoute({}, (): Promise<StoppedAll> => StopAll.stop());
