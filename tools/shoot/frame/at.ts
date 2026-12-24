import { Seed } from "../state.ts";
import type { Step } from "../step.ts";

export const Path = {
  chat: `/c/${Seed.conversation}`,
} as const;

export const At = {
  project: '[data-region="side-top"] [aria-haspopup="menu"]',
  search: '[data-region="side-find"]',
  runPick: '[data-region="run"] .pick',
  runGo: '[data-region="run"] .go',
  chief: '[data-region="chief-place"]',
  news: '[data-region="chief-news"]',
  board: '[data-region="board-place"] .open',
  made: 'button[aria-label="What they made"]',
  closePane: '[data-region="face-head"] button[aria-label="Close"]',
  paneName: '[data-region="pane-name"]',
  historyList: '[data-fold="history-turns"] button',
  settings: '[data-region="side-top"] button[aria-label="Settings"]',
  treeResizer: '[aria-label="Resize the sidebar"]',
  menuRow: '[role="menuitem"], .ink-menu__item',
  tree: '[data-region="workspace-tree"]',
  pageBlock: '[data-region="artifact-page"] .ProseMirror > p',
} as const;

/** The dock holds Run, and opens with its key. */
export const openDock: Step[] = [
  { do: "press", key: "Alt+F12" },
  { do: "wait", ms: 1_000 },
];
