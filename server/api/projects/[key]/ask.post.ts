import { Refusal } from "~~/lib/refusal";
import { Projects } from "~~/server/utils/project";
import { RuleAsk } from "~~/server/utils/rule/ask";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { RuleAnswer } from "~~/shared/types/project";

export default defineEventHandler(async (event): Promise<RuleAnswer> => {
  const key = getRouterParam(event, "key") ?? "";
  const asked = await readValidatedBody(event, (raw) => RuleAsk.Asked.parse(raw));
  try {
    const project = Projects.named(key);
    if (!project) throw new Refusal(`no project '${key}'`, 2);
    return await RuleAsk.ask(project, asked);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
