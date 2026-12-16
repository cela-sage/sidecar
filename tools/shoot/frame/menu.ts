import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

export const menu: ShotState[] = [
  {
    id: "more-menu",
    screen: "Menus",
    state: "More menu open",
    path: Path.chat,
    steps: [{ do: "click", at: At.more }],
  },
  {
    id: "more-menu-row-hover",
    screen: "Menus",
    state: "More menu open, a row hovered",
    path: Path.chat,
    steps: [
      { do: "click", at: At.more },
      { do: "hover", at: At.menuRow, text: "Check for a Claude Code update" },
    ],
  },
  {
    id: "more-menu-key",
    screen: "Menus",
    state: "More menu opened from the keyboard, the second row reached with the arrow key",
    path: Path.chat,
    steps: [
      { do: "focus", at: At.more },
      { do: "press", key: "Enter" },
      { do: "press", key: "ArrowDown" },
      { do: "press", key: "ArrowDown" },
    ],
  },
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
    id: "more-menu-key-pointer",
    screen: "Menus",
    state: "More menu open, the pointer resting on a row while the arrow key moves on",
    path: Path.chat,
    steps: [
      { do: "click", at: At.more },
      { do: "hover", at: At.menuRow, text: "Check for a Claude Code update" },
      { do: "press", key: "ArrowDown" },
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
