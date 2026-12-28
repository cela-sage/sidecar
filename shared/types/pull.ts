export const PullState = ["open", "draft", "merged", "closed"] as const;
export type PullState = (typeof PullState)[number];

export interface PullChecks {
  failed: number;
  passed: number;
  waiting: number;
}

export interface PullSeen {
  at: number;
  checks: PullChecks;
  of: string;
  state: PullState;
  title: string;
  url: string;
  isBlocked?: boolean;
  isConflicted?: boolean;
  overAt?: string;
  review?: "approved" | "asked" | "changes";
}
