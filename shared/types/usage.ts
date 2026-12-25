import z from "zod";

export interface RateLimit {
  kind: string;
  percentUsed: number;
  resetsAt?: string;
}

export const RateLimits = z.array(
  z.object({ kind: z.string().min(1), percentUsed: z.number().min(0), resetsAt: z.string().optional() }),
) satisfies z.ZodType<RateLimit[]>;

export interface ContextFigures {
  window: number;
  tokens?: number;
  percent?: number;
}

export interface ContextPart {
  label: string;
  tokens: number;
}

export interface ContextBreakdown {
  model: string;
  parts: ContextPart[];
  autoCompactPercent?: number;
}

export interface MeasuredCompaction {
  at: number;
  before: number;
  after: number;
}

export interface SessionUsage {
  context: ContextFigures;
  rateLimits: RateLimit[];
  isCompacting?: true;
  breakdown?: ContextBreakdown;
  compactions?: MeasuredCompaction[];
  line?: number;
}
