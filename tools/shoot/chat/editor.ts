import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, Path } from "./at.ts";

const SCREEN = "Document";

// The handles follow the pointer from one block to the next, so a single move onto a block never wakes them.
const reach = (nth: number): Step[] => [
  { do: "hover", at: At.quote, nth },
  { do: "hover", at: At.block, nth },
];

export const editor: ShotState[] = [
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
];
