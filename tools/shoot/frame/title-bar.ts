import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, Path } from "./at.ts";

// The seed's third project has no picture, so its Face opens on Icon.
const editFace: Step[] = [
  { do: "click", at: At.project },
  { do: "click", at: '[aria-label="Projects"] [role="menuitemradio"]', nth: 2 },
  { do: "wait", ms: 800 },
  { do: "click", at: At.project },
  { do: "click", at: At.menuRow, text: "Edit project" },
  { do: "wait", ms: 1_000 },
  { do: "click", at: ".tab", text: "Face" },
  { do: "wait", ms: 600 },
];

export const titleBar: ShotState[] = [
  { id: "listening", screen: "Frame", state: "Listening, no conversation open", path: "/" },
  { id: "conversation", screen: "Frame", state: "A conversation open, at rest", path: Path.chat },
  {
    id: "conversation-full-screen",
    screen: "Frame",
    state: "A conversation open in a full-screen window, with no traffic lights",
    path: Path.chat,
    fullScreen: true,
  },
  {
    id: "back-hover",
    screen: "Title bar",
    state: "Back hovered, its tooltip",
    path: Path.chat,
    steps: [{ do: "hover", at: At.back }],
  },
  {
    id: "project-hover",
    screen: "Title bar",
    state: "Project chip hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.project }],
  },
  {
    id: "project-focus",
    screen: "Title bar",
    state: "Project chip focused from the keyboard",
    path: Path.chat,
    steps: [{ do: "focus", at: At.project }],
  },
  {
    id: "project-menu",
    screen: "Title bar",
    state: "Project menu open",
    path: Path.chat,
    steps: [{ do: "click", at: At.project }],
  },
  {
    id: "project-edit-face",
    screen: "Edit project",
    state: "A project with no picture on its Face, Icon chosen",
    path: Path.chat,
    steps: editFace,
  },
  {
    id: "project-edit-face-pick",
    screen: "Edit project",
    state: "Its icon pick open from the face",
    path: Path.chat,
    steps: [...editFace, { do: "click", at: 'button[aria-label="The project\'s face"]' }, { do: "wait", ms: 600 }],
  },
  {
    id: "project-menu-row-hover",
    screen: "Title bar",
    state: "Project menu open, a row hovered",
    path: Path.chat,
    steps: [
      { do: "click", at: At.project },
      { do: "hover", at: '[aria-label="Projects"] [role="menuitemradio"]' },
    ],
  },
  {
    id: "project-menu-key",
    screen: "Title bar",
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
    screen: "Title bar",
    state: "Project menu open, New project hovered with its tooltip",
    path: Path.chat,
    steps: [
      { do: "click", at: At.project },
      { do: "hover", at: At.menuRow, text: "New project" },
    ],
  },
  {
    id: "search-hover",
    screen: "Title bar",
    state: "Search field hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.search }],
  },
  {
    id: "search-focus",
    screen: "Title bar",
    state: "Search field focused from the keyboard",
    path: Path.chat,
    steps: [{ do: "focus", at: At.search }],
  },
  {
    id: "run-go-hover",
    screen: "Title bar",
    state: "Run's play button hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.runGo }],
  },
  {
    id: "run-pick-hover",
    screen: "Title bar",
    state: "Run's configuration pill hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.runPick }],
  },
  {
    id: "chief-hover",
    screen: "Title bar",
    state: "Need-you button hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.chief }],
  },
];
