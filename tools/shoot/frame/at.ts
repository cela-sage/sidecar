import { Seed } from "../state.ts";

export const Path = {
  chat: `/c/${Seed.conversation}`,
} as const;

export const At = {
  back: '.ink-titlebar button[aria-label="Back"]',
  project: '.ink-titlebar [aria-haspopup="menu"][aria-label^="Switch project"]',
  search: ".ink-titlebar__search",
  runPick: '[data-region="run"] .pick',
  runGo: '[data-region="run"] .go',
  chief: ".ink-titlebar__chief",
  org: 'nav[aria-label="Views"] button[aria-label="Org"]',
  board: 'nav[aria-label="Views"] button[aria-label="Board"]',
  terminal: 'nav[aria-label="Views"] button[aria-label="Terminal"]',
  artifacts: 'nav[aria-label="Beside"] button[aria-label="Artifacts"]',
  conversation: 'nav[aria-label="Beside"] button[aria-label="Conversation"]',
  historyList: '[data-fold="history-turns"] button',
  more: '[data-region="org-more"]',
  usage: ".ink-statusbar__usage",
  conversationMenu: 'button[aria-label="Files, history, branch, cost and context"]',
  treeResizer: '[aria-label="Resize the tree"]',
  menuRow: '[role="menuitem"], .ink-menu__item',
  tree: '[data-region="workspace-tree"]',
  pageBlock: '[data-region="artifact-page"] .ProseMirror > p',
} as const;
