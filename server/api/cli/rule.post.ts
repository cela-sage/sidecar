import z from "zod";
import { route } from "~~/server/utils/route";
import { ProjectRules, type RuleRead } from "~~/server/utils/rule";

const Body = z.object({
  project: z.string().min(1),
  domain: z.string().min(1).optional(),
  team: z.string().min(1).optional(),
  written: z.object({ text: z.string() }).optional(),
  isFromFolders: z.boolean().optional(),
});

export default route({ body: Body }, ({ body }): Promise<RuleRead> => ProjectRules.cli(body));
