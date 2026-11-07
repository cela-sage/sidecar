import z from "zod";
import * as Events from "~~/lib/sidecar/events";
import { Projects } from "~~/server/utils/projects";
import { RunConfigs } from "~~/server/utils/runs/configs";

const Body = z.object({ project: z.string().min(1), name: z.string().min(1) });

const refused = (message: string): never => {
  throw createError({ statusCode: 409, statusMessage: "refused", message });
};

export default defineEventHandler(async (event): Promise<{ removed: true }> => {
  const { project, name } = await readValidatedBody(event, (raw) => Body.parse(raw));
  if (!Projects.find(project)) refused(`sidecar run: no project '${project}'`);
  if (!RunConfigs.remove(project, name)) refused(`sidecar run: ${project} has no '${name}' of its own`);
  Events.publish({ topic: "runs.changed", key: "", data: { project } });
  return { removed: true };
});
