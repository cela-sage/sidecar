import { Config } from "~~/server/utils/conversation/config/option";
import type { ConfigList } from "~~/shared/types/conversation/config";

export default defineEventHandler((event): Promise<ConfigList> => Config.list(getRouterParam(event, "key") || ""));
