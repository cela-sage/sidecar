import { DockTabs } from "~~/server/utils/dock/tabs";

export default defineEventHandler(async (event): Promise<{ closed: true }> => {
  if (!(await DockTabs.close(getRouterParam(event, "id") ?? "")))
    throw createError({ statusCode: 404, statusMessage: "no such terminal" });
  return { closed: true };
});
