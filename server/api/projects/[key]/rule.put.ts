import z from "zod";
import { ProjectRules, type RuleRead } from "~~/server/utils/rule";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Query = z.object({ domain: z.string().min(1).optional(), team: z.string().min(1).optional() });
const Body = z.object({ text: z.string() });

export default defineEventHandler(async (event): Promise<RuleRead> => {
  const project = getRouterParam(event, "key") ?? "";
  const level = await getValidatedQuery(event, (raw) => Query.parse(raw));
  const { text } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return ProjectRules.save({ project, ...level }, text);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
