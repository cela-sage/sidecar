import z from "zod";
import { Place } from "./place.ts";
import type { DeliveryRefusal } from "./conversation/status.ts";

export interface ReviewFile {
  path: string;
  turns: number[];
  original: string[];
  current: string[];
  changes: ReviewChange[];
  /** What a save names as its base, so an edit never lands over text a turn changed since. */
  hash?: string;
  /** The original's id in the review's store, which moves whenever accepting lines moves the original forward. */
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

export interface ReviewSnapshot {
  key: string;
  live: boolean;
  turn: number;
  files: ReviewFile[];
  /** What ⌘Z would take back, or ⌘⇧Z apply again, in the mod's words: "rejecting line 2 of a.ts". */
  redo?: string;
  undo?: string;
}

// Line numbers are 1-based, as a person reads them.
export type ReviewAction =
  | { do: "approve" | "reject"; paths: string[] }
  | { do: "accept-lines" | "reject-lines"; path: string; old: number[]; new: number[] }
  | { do: "undo" | "redo" };

export type ReviewActionReply = { delivered: true } | { delivered: false; reason: "bad-action" | DeliveryRefusal };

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
