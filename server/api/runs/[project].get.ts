import { Projects } from "~~/server/utils/project";
import { RunConfigs } from "~~/server/utils/run/configs";
import type { RunGroup } from "~~/shared/types/run";

export default defineEventHandler((event): RunGroup[] => {
  const project = Projects.find(getRouterParam(event, "project"));
  if (!project) throw createError({ statusCode: 404, statusMessage: "no such project" });
  return RunConfigs.groupsOf(project);
});
