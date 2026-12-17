import z from "zod";
import { ProjectRules, type RuleRead } from "~~/server/utils/rule";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Query = z.object({ domain: z.string().min(1).optional(), team: z.string().min(1).optional() });

export default defineEventHandler(async (event): Promise<RuleRead> => {
  const project = getRouterParam(event, "key") ?? "";
  const level = await getValidatedQuery(event, (raw) => Query.parse(raw));
  try {
    return ProjectRules.read({ project, ...level });
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
