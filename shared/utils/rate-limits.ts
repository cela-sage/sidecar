import z from "zod";
import type { PlanReading, RateLimit } from "../types/usage.ts";

/** Apart from the types the mod reads, since Claude Code loads no mod that imports a package. */
export const RateLimits = z.array(
  z.object({
    kind: z.string().min(1),
    marks: z.array(z.object({ at: z.number(), percentUsed: z.number() })).optional(),
    model: z.string().optional(),
    percentUsed: z.number().min(0),
    resetsAt: z.string().optional(),
  }),
) satisfies z.ZodType<RateLimit[]>;

export const PlanHeld = z.object({
  account: z.string().optional(),
  estimate: z.object({ month: z.number(), today: z.number() }).optional(),
  limits: RateLimits,
  spend: z.object({ currency: z.string(), limit: z.number().optional(), used: z.number().optional() }).optional(),
}) satisfies z.ZodType<PlanReading>;
