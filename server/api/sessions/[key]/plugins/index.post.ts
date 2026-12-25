import z from "zod";
import { Owner } from "~~/server/utils/owner";
import { Plugins } from "~~/server/utils/conversation/config/plugin";
import { Param, ownRoute } from "~~/server/utils/route";
import { PLUGIN_ID, PLUGIN_SCOPES, type PluginDone } from "~~/shared/types/conversation/plugin";
import { OwnerAsks } from "~~/shared/utils/owner";

const Body = z.object({
  act: z.enum(["install", "update", "uninstall", "enable", "disable"]),
  id: z.string().regex(PLUGIN_ID),
  scope: z.enum(PLUGIN_SCOPES).optional(),
});

export default ownRoute({ key: Param, body: Body }, async ({ key, body }): Promise<PluginDone> => {
  const reason = OwnerAsks.plugin(body);
  if (reason) await Owner.confirm(reason);
  return Plugins.change({ key, ...body });
});
