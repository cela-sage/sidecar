export type ResumeScope = "project" | "all";

export type ResumablePresence = "here" | "online" | "asleep";

export interface ResumableHit {
  before: string;
  word: string;
  after: string;
}

export interface ResumableRow {
  key: string;
  title: string;
  at: number;
  branch?: string;
  size: number;
  folder: string;
  presence: ResumablePresence;
  hit?: ResumableHit;
}

export interface ResumableList {
  rows: ResumableRow[];
  total: number;
  counts: Record<ResumeScope, number>;
}

export const RESUME_SCOPES = ["project", "all"] as const;
