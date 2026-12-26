import z from "zod";
import { route } from "~~/server/utils/route";
import { PlanTakers } from "~~/server/utils/usage/takers";
import { LimitKind } from "~~/shared/utils/plan";

const Query = z.object({ limit: z.enum(LimitKind) });

export default route({ query: Query }, ({ query }): Promise<string[]> => PlanTakers.of(query.limit));
