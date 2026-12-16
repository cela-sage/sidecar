import z from "zod";
import * as Events from "~~/server/db/events";
import { Projects } from "~~/server/utils/project";
import { RunConfigs } from "~~/server/utils/run/configs";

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
