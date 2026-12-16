import { Seed } from "../state.ts";

const WORKED = '[data-region="turn-worked"]';
const LAST_SAID = `.answer:has(+ ${WORKED}):not(:has(~ .answer + ${WORKED}))`;

export const Path = {
  chat: `/c/${Seed.conversation}`,
  edits: `/c/${Seed.edits}`,
  online: "/c/5eed0001",
  document: `/c/${Seed.conversation}?artifact=the-sidecar-is-consistent-on`,
  findings: `/c/${Seed.conversation}?artifact=sidecar-sweep-findings`,
  page: `/c/${Seed.conversation}?artifact=ink-faces`,
  todos: `/c/${Seed.conversation}?artifact=comark-check`,
} as const;

export const At = {
  scroll: '[data-region="conversation"] .scroll',
  reply: `[data-region="conversation"] ${LAST_SAID}`,
  copy: `${LAST_SAID} button[aria-label="Copy"], ${LAST_SAID} + ${WORKED} button[aria-label="Copy"]`,
  tools: '[data-region="conversation"] .ink-trace__row',
  mention: '[data-region="conversation"] .mention',
  openThread: '[data-region="conversation"] .mention .foot button',
  ticketTag: '[data-region="conversation"] .ink-tag--ticket',
  channelTag: '[data-region="conversation"] .ink-tag--channel',
  fileTag: '[data-region="conversation"] .ink-tag--file',
  agentTag: '[data-region="conversation"] .ink-tag--agent',
  localLink: '[data-region="conversation"] a[href^="http://localhost"]',
  worked: '[data-region="turn-worked"] .line',
  box: '[data-region="conversation-prompt"] textarea',
  plus: '[data-region="conversation-prompt"] button[aria-label="Attach, model and mode"]',
  send: '[data-region="conversation-prompt"] button[aria-label="Send"]',
  menuRow: '[role="menuitem"], .ink-menu__item',
  conversationMenu: 'button[aria-label="Branch, cost, context and more"]',
  beside: 'nav[aria-label="Beside"] button[aria-label="Artifacts"]',
  tab: '[data-region="artifacts"] [role="tab"]',
  sheetMenu: '[data-region="artifact-sheet"] button[aria-label="Open, copy and fullscreen"]',
  closeSheet: '[data-region="artifact-sheet"] button[aria-label="Close the artifact"]',
  listRow: '[data-region="artifact-row"] .entry',
  openUrl: '[data-region="open-url"] input',
  shrink: '[data-region="artifact-shrink"]',
  island: '[data-region="prompt-island"] textarea',
  block: '[data-region="artifact-page"] .ProseMirror > p',
  quote: '[data-region="artifact-page"] .ProseMirror > blockquote',
  heading: '[data-region="artifact-page"] .ProseMirror > h2',
  fence: '[data-region="artifact-page"] .fence',
  frame: 'iframe[title^="Artifact"]',
} as const;
