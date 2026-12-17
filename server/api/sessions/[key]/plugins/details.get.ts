import z from "zod";
import { Plugins } from "~~/server/utils/conversation/config/plugin";
import { PLUGIN_ID, type PluginAdds } from "~~/shared/types/conversation/plugin";

const Query = z.object({ id: z.string().regex(PLUGIN_ID) });

export default defineEventHandler(async (event): Promise<PluginAdds[]> => {
  const { id } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return Plugins.details(getRouterParam(event, "key") || "", id);
});
