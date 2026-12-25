import { Projects } from "~~/server/utils/project";
import { Param, route } from "~~/server/utils/route";
import { RunConfigs } from "~~/server/utils/run/configs";
import type { RunGroup } from "~~/shared/types/run";

export default route({ project: Param }, ({ project: key }): RunGroup[] => {
  const project = Projects.find(key);
  if (!project) throw createError({ statusCode: 404, statusMessage: "no such project" });
  return RunConfigs.groupsOf(project);
});
