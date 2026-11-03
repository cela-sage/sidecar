import { Config } from "~~/server/utils/sessions/config";
import type { ConfigList } from "~~/shared/types/config";

export default defineEventHandler((event): Promise<ConfigList> => Config.list(getRouterParam(event, "key") || ""));
