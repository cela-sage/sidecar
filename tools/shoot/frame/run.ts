import type { ShotState } from "../state.ts";
import { At, openDock, Path } from "./at.ts";

export const run: ShotState[] = [
  {
    id: "run-menu",
    screen: "Run",
    state: "Run configurations open",
    path: Path.chat,
    steps: [...openDock, { do: "click", at: At.runPick }],
  },
  {
    id: "run-menu-row-hover",
    screen: "Run",
    state: "Run configurations open, a row hovered",
    path: Path.chat,
    steps: [
      ...openDock,
      { do: "click", at: At.runPick },
      { do: "hover", at: '[data-region="run-menu"] [role="menuitem"]', nth: 1 },
    ],
  },
  {
    id: "run-menu-ask-hover",
    screen: "Run",
    state: "Run configurations open, Ask the Chief of Staff hovered with its tooltip",
    path: Path.chat,
    steps: [
      ...openDock,
      { do: "click", at: At.runPick },
      { do: "hover", at: '[data-region="run-menu"] [role="menuitem"]', text: "Ask the Chief of Staff for one" },
    ],
  },
  {
    id: "run-menu-filtered",
    screen: "Run",
    state: "Run configurations filtered",
    path: Path.chat,
    steps: [...openDock, { do: "click", at: At.runPick }, { do: "type", text: "dev" }],
  },
  {
    id: "run-menu-none",
    screen: "Run",
    state: "Run configurations filtered to nothing",
    path: Path.chat,
    steps: [...openDock, { do: "click", at: At.runPick }, { do: "type", text: "qqqzzz" }],
  },
  {
    id: "run-menu-cleared",
    screen: "Run",
    state: "Run configurations filtered, then the filter cleared",
    path: Path.chat,
    steps: [
      ...openDock,
      { do: "click", at: At.runPick },
      { do: "type", text: "dev" },
      { do: "click", at: ".ink-input__clear" },
      { do: "wait", ms: 400 },
    ],
  },
];
