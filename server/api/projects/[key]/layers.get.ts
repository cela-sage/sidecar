import z from "zod";
import { Refusal } from "~~/lib/sidecar/refusal";
import { Projects } from "~~/server/utils/projects";
import { RuleStacks } from "~~/server/utils/rules/stack";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { RuleStack } from "~~/shared/types/project-proposal";

const Query = z.object({ domain: z.string().min(1).optional(), team: z.string().min(1).optional() });

export default defineEventHandler(async (event): Promise<RuleStack> => {
  const key = getRouterParam(event, "key") ?? "";
  const level = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return await Promise.resolve()
    .then(() => {
      const project = Projects.named(key);
      if (!project) throw new Refusal(`no project '${key}'`, 2);
      return RuleStacks.of(project, { project: project.key, ...level });
    })
    .catch(TaskRoute.refused);
});
