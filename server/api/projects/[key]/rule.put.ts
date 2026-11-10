import z from "zod";
import { ProjectRules, type RuleRead } from "~~/server/utils/rules";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Query = z.object({ domain: z.string().min(1).optional(), team: z.string().min(1).optional() });
const Body = z.union([z.object({ text: z.string() }), z.object({ useAll: z.literal(true) })]);

export default defineEventHandler(async (event): Promise<RuleRead> => {
  const project = getRouterParam(event, "key") ?? "";
  const level = await getValidatedQuery(event, (raw) => Query.parse(raw));
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await Promise.resolve()
    .then(() => {
      if ("text" in body) return ProjectRules.save({ project, ...level }, body.text);
      ProjectRules.useAll(project);
      return ProjectRules.read({ project, ...level });
    })
    .catch(TaskRoute.refused);
});
