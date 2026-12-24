import type { ShotState } from "../state.ts";
import { At, openDock, Path } from "./at.ts";

export const sidebar: ShotState[] = [
  { id: "home", screen: "Frame", state: "The window as it opens, on Chief of Staff's chat", path: "/" },
  { id: "conversation", screen: "Frame", state: "A conversation open, at rest", path: Path.chat },
  {
    id: "conversation-full-screen",
    screen: "Frame",
    state: "A conversation open in a full-screen window, with no traffic lights",
    path: Path.chat,
    fullScreen: true,
  },
  {
    id: "project-hover",
    screen: "Sidebar",
    state: "Project's name hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.project }],
  },
  {
    id: "project-focus",
    screen: "Sidebar",
    state: "Project's name focused from the keyboard",
    path: Path.chat,
    steps: [{ do: "focus", at: At.project }],
  },
  {
    id: "project-menu",
    screen: "Sidebar",
    state: "Project menu open",
    path: Path.chat,
    steps: [{ do: "click", at: At.project }],
  },
  {
    id: "project-change",
    screen: "Chief of Staff",
    state: "Change picked in the project menu, so the prompt is Chief of Staff's with the change begun",
    path: Path.chat,
    steps: [
      { do: "click", at: At.project },
      { do: "click", at: At.menuRow, text: "Change" },
      { do: "wait", ms: 600 },
    ],
  },
  {
    id: "project-remove",
    screen: "Chief of Staff",
    state: "Remove project picked in the project menu, so the prompt asks Chief of Staff to remove it",
    path: Path.chat,
    steps: [
      { do: "click", at: At.project },
      { do: "click", at: At.menuRow, text: "Remove project" },
      { do: "wait", ms: 600 },
    ],
  },
  {
    id: "project-menu-row-hover",
    screen: "Sidebar",
    state: "Project menu open, a row hovered",
    path: Path.chat,
    steps: [
      { do: "click", at: At.project },
      { do: "hover", at: '[aria-label="Projects"] [role="menuitemradio"]' },
    ],
  },
  {
    id: "project-menu-key",
    screen: "Sidebar",
    state: "Project menu opened from the keyboard, the next row reached with the arrow key",
    path: Path.chat,
    steps: [
      { do: "focus", at: At.project },
      { do: "press", key: "Enter" },
      { do: "press", key: "ArrowDown" },
    ],
  },
  {
    id: "project-menu-new-hover",
    screen: "Sidebar",
    state: "Project menu open, New project hovered with its tooltip",
    path: Path.chat,
    steps: [
      { do: "click", at: At.project },
      { do: "hover", at: At.menuRow, text: "New project" },
    ],
  },
  {
    id: "search-hover",
    screen: "Sidebar",
    state: "Search field hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.search }],
  },
  {
    id: "search-focus",
    screen: "Sidebar",
    state: "Search field focused from the keyboard",
    path: Path.chat,
    steps: [{ do: "focus", at: At.search }],
  },
  {
    id: "run-go-hover",
    screen: "Dock",
    state: "Run's play button hovered",
    path: Path.chat,
    steps: [...openDock, { do: "hover", at: At.runGo }],
  },
  {
    id: "run-pick-hover",
    screen: "Dock",
    state: "Run's configuration pill hovered",
    path: Path.chat,
    steps: [...openDock, { do: "hover", at: At.runPick }],
  },
  {
    id: "chief-hover",
    screen: "Sidebar",
    state: "Chief of Staff's row and its count of what needs you, hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.chief }],
  },
];
