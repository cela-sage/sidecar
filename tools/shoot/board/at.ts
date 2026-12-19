import { Seed, type ShotState } from "../state.ts";
import type { Step } from "../step.ts";

export const Path = {
  chat: `/c/${Seed.conversation}`,
  files: `/c/${Seed.conversation}?face=files`,
  review: `/c/${Seed.conversation}?face=review`,
  history: `/c/${Seed.conversation}?face=history`,
  editsReview: `/c/${Seed.edits}?face=review`,
  editsHistory: `/c/${Seed.edits}?face=history`,
  editsFiles: `/c/${Seed.edits}?face=files`,
} as const;

export const At = {
  board: 'nav[aria-label="Views"] button[aria-label="Board"]',
  boardRoot: '[data-region="board"]',
  card: '[data-region="board"] .ink-card',
  backlogCard: '[data-region="board"] .column[aria-label="Backlog"] .ink-card',
  filter: '[data-region="board"] .bar :is(.ink-chip, .ink-input--select, select)',
  newTicket: '[data-region="board"] .bar .ink-btn',
  doneMore: '[data-region="board"] .more',
  ticket: '[data-region="board"] .open',
  tree: '[data-region="workspace-tree"]',
  treeName: '[data-region="workspace-tree"] .name',
  domainHead: '[data-region="workspace-tree"] .head.domain',
  teamHead: '[data-region="workspace-tree"] .head.landing',
  fold: '[data-region="workspace-tree"] button[aria-label="Fold"]',
  raised: '[data-region="workspace-tree"] button[aria-label^="Raised to you"]',
  projectChip: '.ink-titlebar [aria-haspopup="menu"][aria-label^="Switch project"]',
  menuRow: '[role="menuitem"], .ink-menu__item',
  channel: '[data-region="channel-front"]',
  channelTab: '[data-region="channel-front"] [role="tab"]',
  post: '[data-region="channel-front"] .post',
  terminal: 'nav[aria-label="Views"] button[aria-label="Terminal"]',
} as const;

export const openBoard: Step[] = [
  { do: "click", at: At.board },
  { do: "wait", ms: 1_500 },
];

export const openTeam = (name: string): Step[] => [
  { do: "click", at: At.treeName, text: name },
  { do: "wait", ms: 1_500 },
];

/** A state of a screen whose path and opening steps its helper already knows. */
export type StateOf = Pick<ShotState, "id" | "state" | "steps" | "widths">;
