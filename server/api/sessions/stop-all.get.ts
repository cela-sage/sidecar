import { StopAll } from "~~/server/utils/sessions/stop-all";
import type { StopAllReach } from "~~/shared/types/session";

export default defineEventHandler(async (): Promise<StopAllReach> => ({ keys: await StopAll.online() }));
