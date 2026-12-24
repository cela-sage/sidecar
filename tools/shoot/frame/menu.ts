import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

export const menu: ShotState[] = [
  {
    id: "tree-domain-menu",
    screen: "Menus",
    state: "A domain's context menu in the tree",
    path: Path.chat,
    steps: [{ do: "click", at: `${At.tree} *`, text: "Product", button: "right" }],
  },
  {
    id: "tree-team-menu",
    screen: "Menus",
    state: "A team's context menu in the tree",
    path: Path.chat,
    steps: [{ do: "click", at: `${At.tree} *`, text: "Sweep", button: "right" }],
  },
  {
    id: "tree-team-menu-key",
    screen: "Menus",
    state: "A team's context menu in the tree, the second row reached with the arrow key",
    path: Path.chat,
    steps: [
      { do: "click", at: `${At.tree} *`, text: "Sweep", button: "right" },
      { do: "press", key: "ArrowDown" },
      { do: "press", key: "ArrowDown" },
    ],
  },
  {
    id: "tree-team-menu-row-hover",
    screen: "Menus",
    state: "A team's context menu in the tree, a row hovered",
    path: Path.chat,
    steps: [
      { do: "click", at: `${At.tree} *`, text: "Sweep", button: "right" },
      { do: "hover", at: At.menuRow, nth: 1 },
    ],
  },
  {
    id: "tree-team-menu-key-pointer",
    screen: "Menus",
    state: "A team's context menu, the pointer resting on a row while the arrow key moves on",
    path: Path.chat,
    steps: [
      { do: "click", at: `${At.tree} *`, text: "Sweep", button: "right" },
      { do: "hover", at: At.menuRow, nth: 1 },
      { do: "press", key: "ArrowDown" },
    ],
  },
];
