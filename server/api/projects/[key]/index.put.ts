import { ProjectEdit } from "~~/server/utils/project/edit";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Project } from "~~/shared/types/workstream/state";

export default defineEventHandler(async (event): Promise<Project> => {
  const key = getRouterParam(event, "key") ?? "";
  const fields = await readValidatedBody(event, (raw) => ProjectEdit.Whole.parse(raw));
  try {
    return ProjectEdit.replace(key, fields);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
