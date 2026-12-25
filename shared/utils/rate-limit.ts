import z from "zod";
import type { RateLimit } from "../types/usage.ts";

export const RateLimits = z.array(
  z.object({ kind: z.string().min(1), percentUsed: z.number().min(0), resetsAt: z.string().optional() }),
) satisfies z.ZodType<RateLimit[]>;
