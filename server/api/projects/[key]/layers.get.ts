import z from "zod";
import { Refusal } from "~~/lib/refusal";
import { Projects } from "~~/server/utils/project";
import { RuleStacks } from "~~/server/utils/rule/stack";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { RuleStack } from "~~/shared/types/project";

const Query = z.object({ domain: z.string().min(1).optional(), team: z.string().min(1).optional() });

export default defineEventHandler(async (event): Promise<RuleStack> => {
  const key = getRouterParam(event, "key") ?? "";
  const level = await getValidatedQuery(event, (raw) => Query.parse(raw));
  try {
    const project = Projects.named(key);
    if (!project) throw new Refusal(`no project '${key}'`, 2);
    return RuleStacks.of(project, { project: project.key, ...level });
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
