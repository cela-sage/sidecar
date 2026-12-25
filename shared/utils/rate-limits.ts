import z from "zod";
import type { RateLimit } from "../types/usage.ts";

/** The plan's limits as the server keeps and streams them, apart from the types the mod reads, since Claude Code loads no mod that imports a package. */
export const RateLimits = z.array(
  z.object({ kind: z.string().min(1), percentUsed: z.number().min(0), resetsAt: z.string().optional() }),
) satisfies z.ZodType<RateLimit[]>;
