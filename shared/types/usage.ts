/** How much of a limit was used by then. */
export interface LimitMark {
  at: number;
  percentUsed: number;
}

export interface RateLimit {
  kind: string;
  percentUsed: number;
  /** How it filled up since it started, as often as Sidecar heard of it. */
  marks?: LimitMark[];
  /** Missing until the limit is first used. */
  resetsAt?: string;
  /** The model whose share of the week it is, by the name the account gives it. */
  model?: string;
}

/** What was paid by use this month, in units of `currency`, where the account says how much. */
export interface PlanSpend {
  currency: string;
  limit?: number;
  used?: number;
}

/** What the transcripts on this Mac cost at list prices, in dollars. */
export interface PlanEstimate {
  month: number;
  today: number;
}

/** How much of a limit one agent used, by Sidecar's estimate. */
export interface PlanTaker {
  key: string;
  percentUsed: number;
}

/** What the account has, and only that: its limits, what it pays by use, or Sidecar's own count where it reports neither. */
export interface PlanReading {
  limits: RateLimit[];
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

/** What a seat asks of its conversation's compaction: when, and what to keep. */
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
  usd?: number;
}
