import { ProjectEdit } from "~~/server/utils/project-edit";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { Project } from "~~/shared/types/task";

export default defineEventHandler(async (event): Promise<Project> => {
  const fields = await readValidatedBody(event, (raw) => ProjectEdit.Created.parse(raw));
  return await Promise.resolve()
    .then(() => ProjectEdit.create(fields))
    .catch(TaskRoute.refused);
});
