import z from "zod";
import { Place } from "./place.ts";

/** A file's two sides, for a diff. */
export interface ReviewFile {
  path: string;
  original: string[];
  current: string[];
  changes: ReviewChange[];
  /** What a save names as its base, so an edit never lands over text a turn changed since. */
  hash?: string;
  /** The original's id in the review's store, which moves whenever keeping lines moves the original forward. */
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

/** A file with lines of the agent's that the user has not kept. */
export const ReviewRow = z.object({
  path: z.string(),
  added: z.number(),
  removed: z.number(),
  /** Moves whenever either side of the file does. */
  version: z.string(),
  isNew: Flag,
  isDeleted: Flag,
  /** One of Claude Code's own, under a `.claude` folder. */
  isOwn: Flag,
  /** Who else changed the same lines since, empty where nobody can be named. */
  mixedWith: z.array(z.string()).optional(),
});
export type ReviewRow = z.infer<typeof ReviewRow>;

/** The branch the agent's files are on, or the worktree that holds them. */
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
  /** The file, the lines or how many files, as in "lines 4-6 of layers.ts". */
  what: z.string(),
});
export type ReviewPast = z.infer<typeof ReviewPast>;

export const ReviewSnapshot = z.object({
  key: z.string(),
  files: z.array(ReviewRow),
  /** The files undone since the agent last worked, each of which can be put back. */
  undone: z.array(z.string()),
  /** The file the agent edits, or edited last. */
  last: z.string().optional(),
  place: ReviewPlace.optional(),
  /** What ⌘Z takes back, and what ⌘⇧Z does again. */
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
    /** Takes committed lines back with a commit of their own. */
    canCommit: z.boolean().default(false),
    /** Takes back the lines someone else changed too. */
    canMix: z.boolean().default(false),
  }),
  z
    .object({
      do: z.enum(["keep-lines", "undo-lines"]),
      path: Path,
      old: LineNumbers,
      new: LineNumbers,
      /** The two sides those numbers were read from. */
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
  /** Git's own words. */
  why?: string;
}

/** `mixed` names the files an undo left alone, because someone else changed the same lines. */
export type ReviewReply = { mixed: string[] } | { refused: ReviewRefusal };

// `claude` is an explicit `sidecar open`, `prompt` someone typing in that session's prompt, `notice` a Mac notification clicked.
export const FollowSource = z.enum(["claude", "prompt", "notice", "none"]);
export type FollowSource = z.infer<typeof FollowSource>;

export const FollowTarget = z.object({
  /** When it was pointed at, so a page that opens later leaves an old one alone. */
  at: z.number(),
  /** The face to show there, such as Review; the client ignores one it does not know. */
  face: z.string().optional(),
  key: z.string().optional(),
  name: z.string().optional(),
  /** Where a notification's click goes, which may be no conversation. */
  place: Place.optional(),
  /** An artifact to open there, which always shows in Artifacts. */
  slug: z.string().optional(),
  source: FollowSource,
});
export type FollowTarget = z.infer<typeof FollowTarget>;

export interface FollowReply {
  listeners: number;
}
