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
  board: '[data-region="board-place"] .open',
  card: '[data-region="board"] .card',
  newTicket: '[data-region="board"] button[aria-label="New ticket"]',
  doneMore: '[data-region="board"] .more',
  ticket: '[data-region="ticket"]',
  ticketPage: '[data-region="ticket-page"]',
  ticketPrompt: '[data-region="ticket-prompt"]',
  tree: '[data-region="workspace-tree"]',
  treeName: '[data-region="workspace-tree"] .name',
  domainHead: '[data-region="workspace-tree"] .head.domain',
  teamHead: '[data-region="workspace-tree"] .head.landing',
  projectChip: '[data-region="side-top"] [aria-haspopup="menu"]',
  menuRow: '[role="menuitem"], .ink-menu__item',
  channel: '[data-region="channel-front"]',
  channelPrompt: '[data-region="channel-prompt"]',
  channelBox: '[data-region="channel-prompt"] textarea',
  post: '[data-region="channel-front"] .post',
  rules: '[data-region="rules"]',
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
