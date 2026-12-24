import { SeedWrite, type ShotState } from "../state.ts";
import { Path } from "./at.ts";
import { face, openGit } from "./faces.ts";

// Presses on the faces that only open, pick, filter or switch a view, so the run sees each control still work.
export const faceActs: ShotState[] = [
  face({
    screen: "File menu",
    id: "files-menu",
    state: "A file tag's menu in a chat message",
    path: Path.chat,
    steps: [
      { do: "click", at: ".ink-tag", text: "the-sidecar-is-consistent-on.md", button: "right" },
      { do: "wait", ms: 600 },
    ],
  }),
  {
    screen: "Review",
    id: "review-edits-hide-unchanged",
    state: "Hide unchanged lines pressed",
    seed: "write",
    path: `/c/${SeedWrite.reviewer}?face=review`,
    steps: [
      { do: "click", at: 'button[aria-label="Hide unchanged lines"]' },
      { do: "wait", ms: 800 },
    ],
  },
  {
    screen: "Review",
    id: "review-edits-wrap",
    state: "Wrap long lines pressed",
    seed: "write",
    path: `/c/${SeedWrite.reviewer}?face=review`,
    steps: [
      { do: "click", at: 'button[aria-label="Wrap long lines"]' },
      { do: "wait", ms: 800 },
    ],
  },
  {
    screen: "Review",
    id: "review-edits-comment",
    state: "Comment pressed, the pick armed",
    seed: "write",
    path: `/c/${SeedWrite.reviewer}?face=review`,
    steps: [
      { do: "click", at: "button", text: "Comment" },
      { do: "wait", ms: 600 },
    ],
  },
  face({
    screen: "Review",
    id: "review-git-hide-unchanged",
    state: "Git, Hide unchanged lines pressed",
    path: Path.review,
    steps: [...openGit, { do: "click", at: 'button[aria-label="Hide unchanged lines"]' }, { do: "wait", ms: 800 }],
  }),
  face({
    screen: "Review",
    id: "review-git-wrap",
    state: "Git, Wrap long lines pressed",
    path: Path.review,
    steps: [...openGit, { do: "click", at: 'button[aria-label="Wrap long lines"]' }, { do: "wait", ms: 800 }],
  }),
  face({
    screen: "Review",
    id: "review-git-blame",
    state: "Git, Blame pressed",
    path: Path.review,
    steps: [...openGit, { do: "click", at: 'button[aria-label^="Blame"]' }, { do: "wait", ms: 1_500 }],
  }),
  face({
    screen: "Review",
    id: "review-git-log-branch",
    state: "The Git log, its branch filter open",
    path: Path.review,
    steps: [
      ...openGit,
      { do: "click", at: 'button[aria-label="Show the git list"]' },
      { do: "wait", ms: 800 },
      { do: "click", at: ".ink-chip", text: "Log" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="review-git-log"] .ink-chip', text: "Branch" },
      { do: "wait", ms: 1_200 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-git-log-author",
    state: "The Git log filtered by an author",
    path: Path.review,
    steps: [
      ...openGit,
      { do: "click", at: 'button[aria-label="Show the git list"]' },
      { do: "wait", ms: 800 },
      { do: "click", at: ".ink-chip", text: "Log" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="review-git-log"] .ink-chip', text: "Author" },
      { do: "wait", ms: 600 },
      { do: "click", at: '[role^="menuitem"]', nth: 1 },
      { do: "wait", ms: 1_200 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-branches-side",
    state: "The branches popover, two rows down, then its side menu",
    path: Path.review,
    steps: [
      ...openGit,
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
      { do: "click", at: 'button[aria-label="Show the turns list"]' },
      { do: "wait", ms: 800 },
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
