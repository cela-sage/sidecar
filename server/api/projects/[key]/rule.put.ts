import z from "zod";
import { Param, route } from "~~/server/utils/route";
import { ProjectRules, type RuleRead } from "~~/server/utils/rule";

const Query = z.object({ domain: z.string().min(1).optional(), team: z.string().min(1).optional() });
const Body = z.object({ text: z.string() });

export default route({ key: Param, query: Query, body: Body }, ({ key: project, query, body: { text } }): RuleRead =>
  ProjectRules.save({ project, ...query }, text),
);
