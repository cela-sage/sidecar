import z from "zod";
import * as Events from "~~/lib/sidecar/events";
import { Projects } from "~~/server/utils/projects";
import { RunConfigs } from "~~/server/utils/runs/configs";

const Body = z.object({
  project: z.string().min(1),
  name: z.string().min(1),
  command: z.string().min(1),
  folder: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<{ added: true }> => {
  const { project, ...entry } = await readValidatedBody(event, (raw) => Body.parse(raw));
  if (!Projects.find(project))
    throw createError({ statusCode: 409, statusMessage: "refused", message: `sidecar run: no project '${project}'` });
  RunConfigs.write(project, entry);
  Events.publish({ topic: "runs.changed", key: "", data: { project } });
  return { added: true };
});
