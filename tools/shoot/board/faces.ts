import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { Path } from "./at.ts";

export const face = ({ screen, id, state, path, steps = [] }: ShotState): ShotState => ({
  id,
  screen,
  state,
  path,
  steps: [{ do: "wait", ms: 1_500 }, ...steps],
});

const list = (name: string): Step[] => [
  { do: "click", at: `button[aria-label="Show the ${name} list"]` },
  { do: "wait", ms: 800 },
];

export const faces: ShotState[] = [
  face({ screen: "Files", id: "files", state: "The Files face, its list folded", path: Path.files }),
  face({ screen: "Files", id: "files-list", state: "The Files list open", path: Path.files, steps: [] }),
  face({
    screen: "Files",
    id: "files-editor",
    state: "A TypeScript file open in the editor",
    path: Path.editsFiles,
    steps: [
      { do: "click", at: '[data-region="files"] button', text: "secret.ts" },
      { do: "wait", ms: 2_500 },
    ],
  }),
  face({
    screen: "Files",
    id: "files-produced",
    state: "The Files list on Produced",
    path: Path.files,
    steps: [
      { do: "click", at: '[data-region="files"] [role="tab"]', text: "Produced" },
      { do: "wait", ms: 1_200 },
    ],
  }),
  face({
    screen: "Files",
    id: "files-interacted",
    state: "The Files list on Interacted",
    path: Path.files,
    steps: [
      { do: "click", at: '[data-region="files"] [role="tab"]', text: "Interacted" },
      { do: "wait", ms: 1_200 },
    ],
  }),
  face({
    screen: "Files",
    id: "files-tab-hover",
    state: "A tab of the Files list hovered",
    path: Path.files,
    steps: [{ do: "hover", at: '[data-region="files"] [role="tab"]', nth: 1 }],
  }),
  face({ screen: "Review", id: "review", state: "The Review face, nothing captured yet", path: Path.review }),
  face({
    screen: "Review",
    id: "review-list",
    state: "The To review list open",
    path: Path.review,
    steps: [],
  }),
  face({
    screen: "Review",
    id: "review-git",
    state: "The Git tab",
    path: Path.review,
    steps: [
      { do: "click", at: '[data-region="review-files"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-git-log",
    state: "The Git tab's Log, its groups folding under their heads",
    path: Path.review,
    steps: [
      { do: "click", at: '[data-region="review-files"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
      ...list("git"),
      { do: "click", at: ".ink-chip", text: "Log" },
      { do: "wait", ms: 1_500 },
      { do: "hover", at: '[data-region="review-git-head"]' },
    ],
  }),
  face({
    screen: "Review",
    id: "review-branches",
    state: "The branches popover",
    path: Path.review,
    steps: [
      { do: "click", at: '[data-region="review-files"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
      { do: "press", key: "b" },
      { do: "wait", ms: 800 },
    ],
  }),
  face({
    screen: "Review",
    id: "review-edits",
    state: "The Review face of a conversation with edits",
    path: Path.editsReview,
  }),
  face({
    screen: "Review",
    id: "review-edits-list",
    state: "Its To review list",
    path: Path.editsReview,
    steps: [],
  }),
  face({ screen: "History", id: "history", state: "The History face on the newest turn", path: Path.history }),
  face({
    screen: "History",
    id: "history-list",
    state: "The Turns list open",
    path: Path.history,
    steps: list("turns"),
  }),
  face({
    screen: "History",
    id: "history-older",
    state: "An older turn",
    path: Path.history,
    steps: [
      { do: "click", at: 'button[aria-label="Older turn"]' },
      { do: "wait", ms: 1_000 },
    ],
  }),
  face({
    screen: "History",
    id: "history-pill-hover",
    state: "Older turn hovered, its tooltip",
    path: Path.history,
    steps: [{ do: "hover", at: 'button[aria-label="Older turn"]' }],
  }),
  face({
    screen: "History",
    id: "history-edits",
    state: "The History face of a conversation with edits",
    path: Path.editsHistory,
  }),
  face({
    screen: "History",
    id: "history-edits-list",
    state: "Its Turns list",
    path: Path.editsHistory,
    steps: list("turns"),
  }),
];
