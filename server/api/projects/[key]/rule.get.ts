import z from "zod";
import { Param, route } from "~~/server/utils/route";
import { ProjectRules } from "~~/server/utils/rule";
import type { RulePage } from "~~/shared/types/project";

const Query = z.object({ domain: z.string().min(1).optional(), team: z.string().min(1).optional() });

export default route({ key: Param, query: Query }, ({ key: project, query }): RulePage =>
  ProjectRules.page({ project, ...query }),
);
