import z from "zod";
import { ProjectRules } from "~~/server/utils/rule";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { RulePage } from "~~/shared/types/project";

const Query = z.object({ domain: z.string().min(1).optional(), team: z.string().min(1).optional() });

export default defineEventHandler(async (event): Promise<RulePage> => {
  const project = getRouterParam(event, "key") ?? "";
  const level = await getValidatedQuery(event, (raw) => Query.parse(raw));
  try {
    return ProjectRules.page({ project, ...level });
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
