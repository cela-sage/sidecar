import z from "zod";
import { Place } from "./place.ts";

export interface ReviewFile {
  path: string;
  original: string[];
  current: string[];
  changes: ReviewChange[];
  hash?: string;
  ending?: string;
  blob?: string;
  isNew?: true;
  isDeleted?: true;
}

// Half-open, 0-based line ranges: `oldStart..oldEnd` in the original became `newStart..newEnd` on disk.
export interface ReviewChange {
  oldStart: number;
  oldEnd: number;
  newStart: number;
  newEnd: number;
}

const Flag = z.literal(true).optional();

export const ReviewRow = z.object({
  path: z.string(),
  added: z.number(),
  removed: z.number(),
  version: z.string(),
  isNew: Flag,
  isDeleted: Flag,
  isOwn: Flag,
  mixedWith: z.array(z.string()).optional(),
});
export type ReviewRow = z.infer<typeof ReviewRow>;

export const ReviewPlace = z.object({
  name: z.string(),
  path: z.string(),
  branch: z.string().optional(),
  isWorktree: z.boolean(),
});
export type ReviewPlace = z.infer<typeof ReviewPlace>;

export const ReviewPastKind = z.enum(["keep", "undo", "put-back"]);
export type ReviewPastKind = z.infer<typeof ReviewPastKind>;

export const ReviewPast = z.object({
  kind: ReviewPastKind,
  what: z.string(),
});
export type ReviewPast = z.infer<typeof ReviewPast>;

export const ReviewSnapshot = z.object({
  key: z.string(),
  files: z.array(ReviewRow),
  undone: z.array(z.string()),
  last: z.string().optional(),
  place: ReviewPlace.optional(),
  back: ReviewPast.optional(),
  forward: ReviewPast.optional(),
});
export type ReviewSnapshot = z.infer<typeof ReviewSnapshot>;

const Path = z.string().startsWith("/");
// Line numbers are 1-based, as a person reads them.
const LineNumbers = z.array(z.number().int().positive());

export const ReviewAction = z.discriminatedUnion("do", [
  z.object({ do: z.literal("keep"), paths: z.array(Path).min(1) }),
  z.object({
    do: z.literal("undo"),
    paths: z.array(Path).min(1),
    canCommit: z.boolean().default(false),
    canMix: z.boolean().default(false),
  }),
  z
    .object({
      do: z.enum(["keep-lines", "undo-lines"]),
      path: Path,
      old: LineNumbers,
      new: LineNumbers,
      blob: z.string().optional(),
      hash: z.string().optional(),
      canCommit: z.boolean().default(false),
    })
    .refine((action) => action.old.length + action.new.length > 0),
  z.object({ do: z.literal("put-back"), path: Path }),
  z.object({ do: z.literal("back") }),
  z.object({ do: z.literal("forward") }),
]);
export type ReviewAction = z.infer<typeof ReviewAction>;
export type ReviewAsk = z.input<typeof ReviewAction>;

export interface ReviewRefusal {
  reason: "still-working" | "committed" | "changed-since" | "commit-failed" | "nothing-left";
  paths: string[];
  why?: string;
}

export type ReviewReply = { mixed: string[] } | { refused: ReviewRefusal };

export const FollowSource = z.enum(["prompt", "notice"]);
export type FollowSource = z.infer<typeof FollowSource>;

/** `text` is what was written in a notification and went nowhere, for the field of its place. */
export const FollowTarget = z.object({
  at: z.number(),
  key: z.string().optional(),
  name: z.string().optional(),
  place: Place.optional(),
  source: FollowSource,
  text: z.string().optional(),
});
export type FollowTarget = z.infer<typeof FollowTarget>;

export interface FollowReply {
  listeners: number;
}
