import { ProjectEdit, type ProjectCreated } from "~~/server/utils/project/edit";
import { TaskRoute } from "~~/server/utils/workstream/route";

export default defineEventHandler(async (event): Promise<ProjectCreated> => {
  const fields = await readValidatedBody(event, (raw) => ProjectEdit.Created.parse(raw));
  try {
    return ProjectEdit.create(fields);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
