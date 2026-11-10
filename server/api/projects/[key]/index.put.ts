import { ProjectEdit } from "~~/server/utils/project-edit";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { Project } from "~~/shared/types/task";

export default defineEventHandler(async (event): Promise<Project> => {
  const key = getRouterParam(event, "key") ?? "";
  const fields = await readValidatedBody(event, (raw) => ProjectEdit.Whole.parse(raw));
  return await Promise.resolve()
    .then(() => ProjectEdit.replace(key, fields))
    .catch(TaskRoute.refused);
});
