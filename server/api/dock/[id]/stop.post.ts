import { DockTabs } from "~~/server/utils/dock";
import { Param, route } from "~~/server/utils/route";

export default route({ id: Param }, async ({ id }): Promise<{ stopped: true }> => {
  if (!(await DockTabs.stop(id))) throw createError({ statusCode: 404, statusMessage: "no such run" });
  return { stopped: true };
});
