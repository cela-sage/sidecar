import z from "zod";
import { ProjectRules, type RuleRead } from "~~/server/utils/rule";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = z.object({
  project: z.string().min(1),
  domain: z.string().min(1).optional(),
  team: z.string().min(1).optional(),
  written: z.object({ text: z.string() }).optional(),
  isFromFolders: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<RuleRead> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await ProjectRules.cli(asked).catch(TaskRoute.refused);
});
