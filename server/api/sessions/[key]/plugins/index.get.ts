import { Plugins } from "~~/server/utils/conversation/config/plugin";
import { Param, route } from "~~/server/utils/route";
import type { PluginList } from "~~/shared/types/conversation/plugin";

export default route({ key: Param }, ({ key }): Promise<PluginList> => Plugins.list(key));
