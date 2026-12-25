import z from "zod";
import { Plugins } from "~~/server/utils/conversation/config/plugin";
import { Param, route } from "~~/server/utils/route";
import { PLUGIN_ID, type PluginAdds } from "~~/shared/types/conversation/plugin";

const Query = z.object({ id: z.string().regex(PLUGIN_ID) });

export default route({ key: Param, query: Query }, ({ key, query: { id } }): Promise<PluginAdds[]> =>
  Plugins.details(key, id),
);
