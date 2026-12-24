import z from "zod";
import { Plan } from "~~/server/utils/usage/plan";
import type { RateLimit } from "~~/shared/types/usage";

const Query = z.object({ fresh: z.literal("1").optional() });

export default defineEventHandler(async (event): Promise<{ rateLimits: RateLimit[] }> => {
  const { fresh } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return { rateLimits: fresh ? await Plan.fresh() : Plan.limits() };
});
