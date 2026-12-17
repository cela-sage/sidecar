import z from "zod";
import { Owner } from "~~/server/utils/owner";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Plugins } from "~~/server/utils/conversation/config/plugin";
import { PLUGIN_ID, PLUGIN_SCOPES, type PluginDone } from "~~/shared/types/conversation/plugin";
import { OwnerAsks } from "~~/shared/utils/owner";

const Body = z.object({
  act: z.enum(["install", "update", "uninstall", "enable", "disable"]),
  id: z.string().regex(PLUGIN_ID),
  scope: z.enum(PLUGIN_SCOPES).optional(),
});

export default defineEventHandler(async (event): Promise<PluginDone> => {
  OwnPage.demand(event);
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  const reason = OwnerAsks.plugin(body);
  if (reason) await Owner.confirm(reason);
  return Plugins.change({ key: getRouterParam(event, "key") || "", ...body });
});
