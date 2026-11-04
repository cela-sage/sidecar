import z from "zod";
import { OwnPage } from "~~/server/utils/own-page";
import { Plugins } from "~~/server/utils/sessions/plugins";
import { PLUGIN_SCOPES, type PluginDone } from "~~/shared/types/plugins";

const Body = z.object({
  act: z.enum(["install", "update", "uninstall", "enable", "disable"]),
  id: z.string().regex(/^[\w.-]+@[\w.-]+$/),
  scope: z.enum(PLUGIN_SCOPES).optional(),
});

export default defineEventHandler(async (event): Promise<PluginDone> => {
  OwnPage.demand(event);
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Plugins.change({ key: getRouterParam(event, "key") || "", ...body });
});
