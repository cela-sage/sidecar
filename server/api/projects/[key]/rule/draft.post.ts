import z from "zod";
import { ProjectRules } from "~~/server/utils/rules";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = z.object({ isReplacing: z.boolean().optional() });

export default defineEventHandler(async (event): Promise<{ isDrafting: true }> => {
  const project = getRouterParam(event, "key") ?? "";
  const { isReplacing = false } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    ProjectRules.startDraft(project, isReplacing);
  } catch (error) {
    return TaskRoute.refused(error);
  }
  return { isDrafting: true };
});
