import type { ReviewFile, ReviewPast, ReviewPastKind, ReviewRefusal } from "~~/shared/types/review";

// 1-based, as the review's own actions take them.
export interface ReviewPicks {
  old: number[];
  new: number[];
}

const hunkOf = (file: ReviewFile, change: number): ReviewPicks => {
  const c = file.changes[change];
  if (!c) return { old: [], new: [] };
  const span = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, k) => from + k + 1);
  return { old: span(c.oldStart, c.oldEnd), new: span(c.newStart, c.newEnd) };
};

const namesOf = (paths: readonly string[]): string => {
  const [first = ""] = paths;
  return paths.length === 1 ? basename(first) : plural(paths.length, "file");
};

const BACK: Record<ReviewPastKind, (what: string) => string> = {
  keep: (what) => `Review ${what} again`,
  undo: (what) => `Put ${what} back`,
  "put-back": (what) => `Undo ${what} again`,
};

const FORWARD: Record<ReviewPastKind, (what: string) => string> = {
  keep: (what) => `Keep ${what} again`,
  undo: (what) => `Undo ${what} again`,
  "put-back": (what) => `Put ${what} back again`,
};

/** What ⌘Z and ⌘⇧Z do next, named by what the last press did. */
const travel = {
  back: ({ kind, what }: ReviewPast): string => BACK[kind](what),
  forward: ({ kind, what }: ReviewPast): string => FORWARD[kind](what),
};

const REFUSED: Record<ReviewRefusal["reason"], (names: string, refusal: ReviewRefusal) => string> = {
  "changed-since": (names) => `${names} changed since, so nothing moved.`,
  committed: (names) => `${names} is already committed.`,
  "commit-failed": (names, { why }) => `Git didn't take the commit, so ${names} stayed as it is. ${why ?? ""}`.trim(),
  "nothing-left": () => "There is nothing left to undo there.",
  "still-working": () => "Keep or undo once the turn is over.",
};

const refused = (refusal: ReviewRefusal): string => REFUSED[refusal.reason](namesOf(refusal.paths), refusal);

/** "Kai changed these lines too", for a file someone else worked on in the same place. */
const mixed = (names: readonly string[]): string =>
  `${names.length ? names.join(" and ") : "Someone else"} changed these lines too`;

export const Review = { hunkOf, mixed, namesOf, refused, travel };
