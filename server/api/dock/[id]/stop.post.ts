import { DockTabs } from "~~/server/utils/dock/tabs";

export default defineEventHandler(async (event): Promise<{ stopped: true }> => {
  if (!(await DockTabs.stop(getRouterParam(event, "id") ?? "")))
    throw createError({ statusCode: 404, statusMessage: "no such run" });
  return { stopped: true };
});
