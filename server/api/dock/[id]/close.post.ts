import { DockTabs } from "~~/server/utils/dock";
import { Param, route } from "~~/server/utils/route";

export default route({ id: Param }, async ({ id }): Promise<{ closed: true }> => {
  if (!(await DockTabs.close(id))) throw createError({ statusCode: 404, statusMessage: "no such terminal" });
  return { closed: true };
});
