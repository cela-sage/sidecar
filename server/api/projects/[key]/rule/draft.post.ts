import z from "zod";
import { Param, route } from "~~/server/utils/route";
import { ProjectRules } from "~~/server/utils/rule";

const Body = z.object({ isReplacing: z.boolean().optional() });

export default route({ key: Param, body: Body }, ({ key: project, body }): { isDrafting: true } => {
  const { isReplacing = false } = body;
  ProjectRules.startDraft(project, isReplacing);
  return { isDrafting: true };
});
