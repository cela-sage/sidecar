import z from "zod";
import { Projects } from "~~/server/utils/projects";
import { RunConfigs } from "~~/server/utils/runs/configs";
import type { RunGroup } from "~~/shared/types/runs";

const Body = z.object({ project: z.string().min(1) });

export default defineEventHandler(async (event): Promise<{ groups: RunGroup[] }> => {
  const { project: key } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const project = Projects.find(key);
  if (!project)
    throw createError({ statusCode: 409, statusMessage: "refused", message: `sidecar run: no project '${key}'` });
  return { groups: RunConfigs.groupsOf(project) };
});
