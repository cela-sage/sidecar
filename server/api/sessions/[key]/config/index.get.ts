import { Config } from "~~/server/utils/conversation/config/option";
import { Param, route } from "~~/server/utils/route";
import type { ConfigList } from "~~/shared/types/conversation/config";

export default route({ key: Param }, ({ key }): Promise<ConfigList> => Config.list(key));
