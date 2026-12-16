import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

export const rail: ShotState[] = [
  {
    id: "rail-org-hover",
    screen: "Rail",
    state: "Org hovered, its tooltip",
    path: Path.chat,
    steps: [{ do: "hover", at: At.org }],
  },
  {
    id: "rail-board-hover",
    screen: "Rail",
    state: "Board hovered, its tooltip",
    path: Path.chat,
    steps: [{ do: "hover", at: At.board }],
  },
  {
    id: "rail-board-current",
    screen: "Rail",
    state: "Board open, so Board is the current rail button",
    path: Path.chat,
    steps: [
      { do: "click", at: At.board },
      { do: "wait", ms: 1_500 },
    ],
  },
  {
    id: "rail-review-hover",
    screen: "Right rail",
    state: "Board open, Review hovered with its count",
    path: Path.chat,
    steps: [
      { do: "click", at: At.board },
      { do: "wait", ms: 1_500 },
      { do: "hover", at: 'nav[aria-label="Beside"] button[aria-label="Review"]' },
    ],
  },
  {
    id: "rail-focus",
    screen: "Rail",
    state: "Org focused from the keyboard",
    path: Path.chat,
    steps: [{ do: "focus", at: At.org }],
  },
  {
    id: "terminal-hover",
    screen: "Rail",
    state: "Terminal hovered, its tooltip",
    path: Path.chat,
    steps: [{ do: "hover", at: At.terminal }],
  },
  {
    id: "artifacts-hover",
    screen: "Right rail",
    state: "Artifacts hovered, its tooltip and count",
    path: Path.chat,
    steps: [{ do: "hover", at: At.artifacts }],
  },
  {
    id: "artifacts-open",
    screen: "Right rail",
    state: "Artifacts open, so Artifacts is pressed",
    path: Path.chat,
    steps: [
      { do: "click", at: At.artifacts },
      { do: "wait", ms: 1_500 },
    ],
  },
  {
    id: "more-hover",
    screen: "Status bar",
    state: "More hovered, its tooltip",
    path: Path.chat,
    steps: [{ do: "hover", at: At.more }],
  },
  {
    id: "usage-hover",
    screen: "Status bar",
    state: "Weekly usage hovered, its tooltip",
    path: Path.chat,
    steps: [{ do: "hover", at: At.usage }],
  },
  {
    id: "tree-resizer-hover",
    screen: "Panes",
    state: "The tree's resize handle hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.treeResizer }],
  },
];
