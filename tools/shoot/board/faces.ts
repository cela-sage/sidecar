import type { ShotState } from "../state.ts";
import { Path } from "./at.ts";

const face = (screen: string, id: string, state: string, path: string, steps: ShotState["steps"] = []): ShotState => ({
  id,
  screen,
  state,
  path,
  steps: [{ do: "wait", ms: 1_500 }, ...steps],
});

const list = (name: string): ShotState["steps"] => [
  { do: "click", at: `button[aria-label="Show the ${name} list"]` },
  { do: "wait", ms: 800 },
];

export const faces: ShotState[] = [
  face("Files", "files", "The Files face, its list folded", Path.files),
  face("Files", "files-stripe-hover", "The folded list's stripe hovered", Path.files, [
    { do: "hover", at: 'button[aria-label="Show the files list"]' },
  ]),
  face("Files", "files-list", "The Files list open", Path.files, list("files")),
  face("Files", "files-file", "A file open in the Files face", Path.files, [
    ...list("files"),
    { do: "click", at: '[data-region="files"] [role="treeitem"]', nth: 2 },
    { do: "wait", ms: 1_500 },
  ]),
  face("Files", "files-row-hover", "A file row hovered", Path.files, [
    ...list("files"),
    { do: "hover", at: '[data-region="files"] [role="treeitem"]', nth: 1 },
  ]),
  face("Review", "review", "The Review face, nothing captured yet", Path.review),
  face("Review", "review-list", "The To review list open", Path.review, list("to review")),
  face("Review", "review-git", "The Git tab", Path.review, [
    ...list("to review"),
    { do: "click", at: '[data-region="review"] [role="tab"]', text: "Git" },
    { do: "wait", ms: 1_500 },
  ]),
  face("Review", "review-branches", "The branches popover", Path.review, [
    ...list("to review"),
    { do: "click", at: '[data-region="review"] [role="tab"]', text: "Git" },
    { do: "wait", ms: 1_500 },
    { do: "press", key: "b" },
    { do: "wait", ms: 800 },
  ]),
  face("Review", "review-edits", "The Review face of a conversation with edits", Path.editsReview),
  face("Review", "review-edits-list", "Its To review list", Path.editsReview, list("to review")),
  face("History", "history", "The History face on the newest turn", Path.history),
  face("History", "history-list", "The Turns list open", Path.history, list("turns")),
  face("History", "history-older", "An older turn", Path.history, [
    { do: "click", at: 'button[aria-label="Older turn"]' },
    { do: "wait", ms: 1_000 },
  ]),
  face("History", "history-pill-hover", "Older turn hovered, its tooltip", Path.history, [
    { do: "hover", at: 'button[aria-label="Older turn"]' },
  ]),
  face("History", "history-edits", "The History face of a conversation with edits", Path.editsHistory),
  face("History", "history-edits-list", "Its Turns list", Path.editsHistory, list("turns")),
];
