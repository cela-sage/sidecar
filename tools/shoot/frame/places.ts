import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

export const places: ShotState[] = [
  {
    id: "board-place-hover",
    screen: "Sidebar",
    state: "Board hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.board }],
  },
  {
    id: "board-place-front",
    screen: "Sidebar",
    state: "Board open, so its row is the one in front",
    path: Path.chat,
    steps: [
      { do: "click", at: At.board },
      { do: "wait", ms: 1_500 },
    ],
  },
  {
    id: "settings-open",
    screen: "Settings",
    state: "Settings open over the panes",
    path: Path.chat,
    steps: [
      { do: "click", at: At.settings },
      { do: "wait", ms: 600 },
    ],
  },
  {
    id: "made-hover",
    screen: "Side pane",
    state: "What they made hovered, its tooltip",
    path: Path.chat,
    steps: [{ do: "hover", at: At.made }],
  },
  {
    id: "made-open",
    screen: "Side pane",
    state: "What they made pressed, the pane open on Made",
    path: Path.chat,
    steps: [
      { do: "click", at: At.made },
      { do: "wait", ms: 1_500 },
    ],
  },
  {
    id: "tree-resizer-hover",
    screen: "Panes",
    state: "The sidebar's resize handle hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.treeResizer }],
  },
  {
    id: "face-review",
    screen: "Side pane",
    state: "Review open beside the conversation",
    path: `${Path.chat}?face=review`,
    steps: [{ do: "wait", ms: 1_500 }],
  },
  {
    id: "face-files",
    screen: "Side pane",
    state: "Files open beside the conversation",
    path: `${Path.chat}?face=files`,
    steps: [{ do: "wait", ms: 1_500 }],
  },
  {
    id: "face-history",
    screen: "Side pane",
    state: "History open beside the conversation",
    path: `${Path.chat}?face=history`,
    steps: [{ do: "wait", ms: 1_500 }],
  },
  {
    id: "made-close",
    screen: "Side pane",
    state: "The pane open, then Back to the chat pressed",
    path: `${Path.chat}?face=artifacts`,
    steps: [
      { do: "wait", ms: 1_500 },
      { do: "click", at: At.toChat },
    ],
  },
  {
    id: "face-review-git-branches",
    screen: "Side pane",
    state: "Review beside the conversation, its Git tab, then B for the branches",
    path: `${Path.chat}?face=review`,
    steps: [
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="review"] [role="tab"]', text: "Git" },
      { do: "wait", ms: 1_500 },
      { do: "press", key: "b" },
      { do: "wait", ms: 800 },
    ],
  },
  {
    id: "face-history-list",
    screen: "Side pane",
    state: "History beside the conversation, its folded list opened from the head",
    path: `${Path.chat}?face=history`,
    steps: [
      { do: "wait", ms: 1_500 },
      { do: "click", at: At.historyList },
    ],
  },
];
