import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, Path } from "./at.ts";

const SCREEN = "Document";

// The handles follow the pointer from one block to the next, so a single move onto a block never wakes them.
const newLine: Step[] = [
  { do: "click", at: At.block, nth: 0 },
  { do: "press", key: "End" },
  { do: "press", key: "Enter" },
];

const reach = (nth: number): Step[] => [
  { do: "hover", at: At.quote, nth },
  { do: "hover", at: At.block, nth },
];

export const editor: ShotState[] = [
  {
    id: "editor-todos",
    screen: SCREEN,
    state: "A document's to-dos, one ticked and one open",
    path: Path.todos,
    steps: [],
  },
  {
    id: "editor-block-hover",
    screen: SCREEN,
    state: "A paragraph hovered, its block handles",
    path: Path.document,
    steps: reach(0),
  },
  {
    id: "editor-heading-hover",
    screen: SCREEN,
    state: "A heading hovered, its block handles",
    path: Path.document,
    steps: [
      { do: "hover", at: At.quote, nth: 0 },
      { do: "hover", at: At.heading, nth: 0 },
    ],
  },
  {
    id: "editor-diagram",
    screen: SCREEN,
    state: "A document's mermaid diagram",
    path: Path.document,
    steps: [{ do: "hover", at: At.fence, nth: 0 }],
  },
  {
    id: "editor-code",
    screen: SCREEN,
    state: "Paths in backticks that wrap",
    path: Path.document,
    steps: [{ do: "scroll", at: '[data-region="artifact-sheet"] .read', to: 700 }],
  },
  {
    id: "editor-tables",
    screen: SCREEN,
    state: "A document of tables",
    path: Path.findings,
    steps: [{ do: "scroll", at: '[data-region="artifact-sheet"] .read', to: 500 }],
  },
  {
    id: "editor-slash",
    screen: SCREEN,
    state: "A slash typed on a new line, the full block list",
    path: Path.document,
    steps: [...newLine, { do: "type", text: "/" }],
  },
  {
    id: "editor-slash-filtered",
    screen: SCREEN,
    state: "A slash and two letters typed, the filtered block list",
    path: Path.document,
    steps: [...newLine, { do: "type", text: "/" }, { do: "type", text: "ta" }],
  },
  {
    id: "editor-slash-key",
    screen: SCREEN,
    state: "The block list walked with the arrow key",
    path: Path.document,
    steps: [
      ...newLine,
      { do: "type", text: "/" },
      { do: "press", key: "ArrowDown" },
      { do: "press", key: "ArrowDown" },
    ],
  },
  {
    id: "editor-slash-key-pointer",
    screen: SCREEN,
    state: "The block list walked with the arrow key while the pointer rests on another row",
    path: Path.document,
    steps: [
      ...newLine,
      { do: "type", text: "/" },
      { do: "hover", at: At.menuRow, text: "Quote" },
      { do: "press", key: "ArrowDown" },
      { do: "press", key: "ArrowDown" },
    ],
  },
  {
    id: "editor-toolbar",
    screen: SCREEN,
    state: "Words selected, the toolbar over them",
    path: Path.document,
    steps: [
      { do: "click", at: At.block, nth: 0 },
      { do: "press", key: "End" },
      { do: "press", key: "Shift+Home" },
    ],
  },
];
