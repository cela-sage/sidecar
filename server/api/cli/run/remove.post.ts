import z from "zod";
import { Refusal } from "~~/lib/refusal";
import * as Events from "~~/server/db/events";
import { Projects } from "~~/server/utils/project";
import { route } from "~~/server/utils/route";
import { RunConfigs } from "~~/server/utils/run/configs";

const Body = z.object({ project: z.string().min(1), name: z.string().min(1) });

export default route({ body: Body }, ({ body: { project, name } }): { removed: true } => {
  if (!Projects.find(project)) throw new Refusal(`sidecar run: no project '${project}'`);
  if (!RunConfigs.remove(project, name)) throw new Refusal(`sidecar run: ${project} has no '${name}' of its own`);
  Events.publish({ topic: "runs.changed", key: "", data: { project } });
  return { removed: true };
});
