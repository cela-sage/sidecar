import z from "zod";
import { route } from "~~/server/utils/route";
import { PlanTakers } from "~~/server/utils/usage/takers";
import type { PlanTaker } from "~~/shared/types/usage";
import { LimitKind } from "~~/shared/utils/plan";

const Query = z.object({ limit: z.enum(LimitKind) });

export default route({ query: Query }, ({ query }): Promise<PlanTaker[]> => PlanTakers.of(query.limit));
