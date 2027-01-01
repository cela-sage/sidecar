export interface LimitMark {
  at: number;
  percentUsed: number;
}

export interface RateLimit {
  kind: string;
  percentUsed: number;
  marks?: LimitMark[];
  resetsAt?: string;
  model?: string;
}

export interface PlanSpend {
  currency: string;
  limit?: number;
  used?: number;
}

export interface PlanEstimate {
  month: number;
  today: number;
}

export interface PlanReading {
  limits: RateLimit[];
  account?: string;
  estimate?: PlanEstimate;
  spend?: PlanSpend;
}

export interface ContextFigures {
  window: number;
  tokens?: number;
  percent?: number;
}

export const ContextPartKind = [
  "system",
  "tools",
  "rules",
  "skills",
  "mcp",
  "agents",
  "summary",
  "conversation",
] as const;

export type ContextPartKind = (typeof ContextPartKind)[number];

export interface ContextItem {
  name: string;
  tokens: number;
}

export interface ContextPart {
  kind: ContextPartKind;
  tokens: number;
  items?: ContextItem[];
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
  summary?: number;
}

export interface CompactionRule {
  line?: number;
  focus?: string;
}

export interface SessionUsage {
  context: ContextFigures;
  rateLimits: RateLimit[];
  breakdown?: ContextBreakdown;
  compactions?: MeasuredCompaction[];
  line?: number;
  softLine?: number;
  usd?: number;
}
