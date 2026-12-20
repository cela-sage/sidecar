import { ProjectChange } from "~~/server/utils/project/change";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Project } from "~~/shared/types/workstream/state";

export default defineEventHandler(async (event): Promise<Project> => {
  const body = await readValidatedBody(event, (raw) => ProjectChange.Body.parse(raw));
  try {
    return ProjectChange.change(body);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
