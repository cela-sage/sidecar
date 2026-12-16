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
      { do: "hover", at: At.menuRow, text: "Files" },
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
    id: "conversation-menu",
    screen: "Menus",
    state: "Conversation menu open",
    path: Path.chat,
    steps: [{ do: "click", at: At.conversationMenu }],
  },
  {
    id: "conversation-menu-hover",
    screen: "Menus",
    state: "Conversation menu button hovered, its tooltip",
    path: Path.chat,
    steps: [{ do: "hover", at: At.conversationMenu }],
  },
  {
    id: "conversation-menu-row-hover",
    screen: "Menus",
    state: "Conversation menu open, a row hovered",
    path: Path.chat,
    steps: [
      { do: "click", at: At.conversationMenu },
      { do: "hover", at: At.menuRow, text: "Files" },
    ],
  },
  {
    id: "conversation-menu-more",
    screen: "Menus",
    state: "Conversation menu, Rename, stop and more open",
    path: Path.chat,
    steps: [
      { do: "click", at: At.conversationMenu },
      { do: "click", at: At.menuRow, text: "Rename, stop and more" },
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
];
