import * as Events from "~~/server/db/events";
import { Param, route } from "~~/server/utils/route";
import { TaskTrash } from "~~/server/utils/workstream/trash";

export default route({ slug: Param }, ({ slug }): { restored: true } => {
  if (!TaskTrash.restore(slug))
    throw createError({ statusCode: 404, statusMessage: `nothing to restore for '${slug}'` });
  Events.publish({ topic: "task.changed", data: { slug, state: "unassigned" } });
  return { restored: true };
});
