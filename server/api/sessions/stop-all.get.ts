import { StopAll } from "~~/server/utils/conversation/process/stop-all";
import type { StopAllReach } from "~~/shared/types/conversation/status";

export default defineEventHandler(async (): Promise<StopAllReach> => ({ keys: await StopAll.online() }));
