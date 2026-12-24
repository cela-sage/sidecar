import { ProjectFind } from "~~/server/utils/project/find";
import { TaskRoute } from "~~/server/utils/workstream/route";

export default defineEventHandler(async (event): Promise<{ path: string }> => {
  const asked = await readValidatedBody(event, (raw) => ProjectFind.Asked.parse(raw));
  try {
    return { path: ProjectFind.near(asked) };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
