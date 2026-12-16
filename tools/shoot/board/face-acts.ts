import type { ShotState } from "../state.ts";
import { Path } from "./at.ts";
import { face } from "./faces.ts";

// Presses on the faces that only open, pick, filter or switch a view, so the run sees each control still work.
export const faceActs: ShotState[] = [
  face({
    screen: "Files",
    id: "files-menu",
    state: "A file's menu in the Files list",
    path: Path.editsFiles,
    steps: [
      { do: "click", at: '[data-region="files"] button', text: "secret.ts", button: "right" },
      { do: "wait", ms: 600 },
    ],
  }),
  face({
    screen: "Files",
    id: "files-menu-open",
    state: "A file's menu, then Open",
    path: Path.editsFiles,
    steps: [
      { do: "click", at: '[data-region="files"] button', text: "secret.ts", button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: '[role^="menuitem"]', text: "Open" },
      { do: "wait", ms: 2_000 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-edits-hide-unchanged",
    state: "Hide unchanged lines pressed",
    path: Path.editsReview,
    steps: [
      { do: "click", at: 'button[aria-label="Hide unchanged lines"]' },
      { do: "wait", ms: 800 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-edits-wrap",
    state: "Wrap long lines pressed",
    path: Path.editsReview,
    steps: [
      { do: "click", at: 'button[aria-label="Wrap long lines"]' },
      { do: "wait", ms: 800 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-edits-comment",
    state: "Comment pressed, the pick armed",
    path: Path.editsReview,
    steps: [
      { do: "click", at: '[data-region="comment-arm"]' },
      { do: "wait", ms: 600 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-git-hide-unchanged",
    state: "The Git tab, Hide unchanged lines pressed",
    path: Path.review,
    steps: [
      { do: "click", at: '[data-region="review-files"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: 'button[aria-label="Hide unchanged lines"]' },
      { do: "wait", ms: 800 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-git-wrap",
    state: "The Git tab, Wrap long lines pressed",
    path: Path.review,
    steps: [
      { do: "click", at: '[data-region="review-files"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: 'button[aria-label="Wrap long lines"]' },
      { do: "wait", ms: 800 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-git-blame",
    state: "The Git tab, Blame pressed",
    path: Path.review,
    steps: [
      { do: "click", at: '[data-region="review-files"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: 'button[aria-label^="Blame"]' },
      { do: "wait", ms: 1_500 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-git-log-branch",
    state: "The Git log, its branch filter open",
    path: Path.review,
    steps: [
      { do: "click", at: '[data-region="review-files"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
      { do: "press", key: "3" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="review-git-log"] .ink-chip', text: "This branch" },
      { do: "wait", ms: 1_200 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-git-log-author",
    state: "The Git log filtered by a commit's author",
    path: Path.review,
    steps: [
      { do: "click", at: '[data-region="review-files"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
      { do: "press", key: "3" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="review-git-log"] .maker' },
      { do: "wait", ms: 1_200 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-branches-side",
    state: "The branches popover, two rows down, then its side menu",
    path: Path.review,
    steps: [
      { do: "click", at: '[data-region="review-files"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
      { do: "press", key: "b" },
      { do: "wait", ms: 800 },
      { do: "press", key: "ArrowDown" },
      { do: "press", key: "ArrowDown" },
      { do: "press", key: "ArrowRight" },
      { do: "wait", ms: 600 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-jobs",
    state: "Jobs pressed, the files under .claude/jobs shown",
    path: Path.review,
    steps: [
      { do: "click", at: ".ink-chip", text: "Jobs" },
      { do: "wait", ms: 800 },
    ],
  }),
  face({
    screen: "History",
    id: "history-changes-only",
    state: "Changes only pressed",
    path: Path.history,
    steps: [
      { do: "click", at: ".ink-chip", text: "Changes only" },
      { do: "wait", ms: 800 },
    ],
  }),
  face({
    screen: "History",
    id: "history-newer",
    state: "An older turn, then Newer turn",
    path: Path.history,
    steps: [
      { do: "click", at: 'button[aria-label="Older turn"]' },
      { do: "wait", ms: 1_000 },
      { do: "click", at: 'button[aria-label="Newer turn"]' },
      { do: "wait", ms: 1_000 },
    ],
  }),
  face({
    screen: "History",
    id: "history-trace",
    state: "The reply's Trace opened",
    path: Path.history,
    steps: [
      { do: "click", at: ".ink-trace__row" },
      { do: "wait", ms: 800 },
    ],
  }),
];
