import z from "zod";
import { ProjectRules, type RuleRead } from "~~/server/utils/rules";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = z.object({
  project: z.string().min(1),
  domain: z.string().min(1).optional(),
  team: z.string().min(1).optional(),
  written: z.object({ text: z.string() }).optional(),
  isDrafted: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<RuleRead> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await ProjectRules.cli(asked).catch(TaskRoute.refused);
});
