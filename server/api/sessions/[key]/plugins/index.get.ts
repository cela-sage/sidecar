import { Plugins } from "~~/server/utils/sessions/plugins";
import type { PluginList } from "~~/shared/types/plugins";

export default defineEventHandler((event): Promise<PluginList> => Plugins.list(getRouterParam(event, "key") || ""));
