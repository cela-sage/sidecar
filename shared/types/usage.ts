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

/** The curve of a window that has ended, or that a switch of account or a real drop cut off before its end. */
export interface LimitCurve {
  kind: string;
  model?: string;
  account?: string;
  startedAt: number;
  endsAt: number;
  percentUsed: number;
  marks: LimitMark[];
}

export const SpendStep = ["hour", "day", "week"] as const;
export type SpendStep = (typeof SpendStep)[number];

export const SpendGroup = ["project", "agent", "model"] as const;
export type SpendGroup = (typeof SpendGroup)[number];

/** What one project, agent or model used in an hour, a day or a week of the user's own time zone. */
export interface SpendSum {
  at: number;
  of?: string;
  name?: string;
  output: number;
  newInput: number;
  cacheReads: number;
  usd: number;
  hasUnpriced?: boolean;
  workedMs: number;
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

/** What a seat leaves out of the context Claude Code starts it with. */
export interface SeatLoad {
  hides?: string[];
  skillChars?: number;
  fileChars?: number;
}

export interface CompactionRule {
  line?: number;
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
