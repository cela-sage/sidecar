import { Plugins } from "~~/server/utils/conversation/config/plugin";
import type { PluginList } from "~~/shared/types/conversation/plugin";

export default defineEventHandler((event): Promise<PluginList> => Plugins.list(getRouterParam(event, "key") || ""));
