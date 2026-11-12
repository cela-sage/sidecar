import z from "zod";

export type ResumeScope = "project" | "all";

export const ResumablePresence = z.enum(["here", "online", "asleep"]);
export type ResumablePresence = z.infer<typeof ResumablePresence>;

export const ResumableHit = z.object({
  before: z.string(),
  word: z.string(),
  after: z.string(),
});
export type ResumableHit = z.infer<typeof ResumableHit>;

export const ResumableRow = z.object({
  key: z.string(),
  title: z.string(),
  at: z.number(),
  branch: z.string().optional(),
  size: z.number(),
  folder: z.string(),
  presence: ResumablePresence,
  hit: ResumableHit.optional(),
});
export type ResumableRow = z.infer<typeof ResumableRow>;

export interface ResumableList {
  rows: ResumableRow[];
  total: number;
  counts: Record<ResumeScope, number>;
}

export const RESUME_SCOPES = ["project", "all"] as const;
