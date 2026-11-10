import { ProjectEdit, type ProjectCreated } from "~~/server/utils/project-edit";
import { TaskRoute } from "~~/server/utils/tasks/route";

export default defineEventHandler(async (event): Promise<ProjectCreated> => {
  const fields = await readValidatedBody(event, (raw) => ProjectEdit.Created.parse(raw));
  return await Promise.resolve()
    .then(() => ProjectEdit.create(fields))
    .catch(TaskRoute.refused);
});
