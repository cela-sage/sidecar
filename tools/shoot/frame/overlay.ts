import { At as BoardAt } from "../board/at.ts";
import { At as ChatAt } from "../chat/at.ts";
import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, Path } from "./at.ts";

const SELECT = '[data-region="board"] .bar .ink-input--select';
const toBoard: Step[] = [
  { do: "click", at: BoardAt.board },
  { do: "wait", ms: 1_500 },
];

export const overlay: ShotState[] = [
  {
    id: "block-handle-tooltip",
    screen: "Tooltip",
    state: "A page open beside the conversation, a block's handle hovered with its tooltip",
    path: `${Path.chat}?artifact=sidecar-sweep-findings`,
    steps: [
      { do: "wait", ms: 1_500 },
      { do: "click", at: At.pageBlock },
      { do: "hover", at: At.pageBlock },
      { do: "hover", at: 'button[aria-label="Drag to move, click to select"]' },
    ],
  },
  {
    id: "artifact-tab-hover",
    screen: "Tooltip",
    state: "A page open beside the conversation, its cut tab hovered",
    path: `${Path.chat}?artifact=sidecar-sweep-findings`,
    steps: [
      { do: "wait", ms: 1_500 },
      { do: "hover", at: '[data-region="conversation-stage"] [role="tab"]', nth: 1 },
    ],
  },
  {
    id: "toast",
    screen: "Toast",
    state: "A toast after a copy",
    path: Path.chat,
    steps: [
      { do: "click", at: 'button[aria-label="Copy"]' },
      { do: "wait", ms: 300 },
    ],
  },
  {
    id: "select-open",
    screen: "Select",
    state: "The board's Team filter opened",
    path: Path.chat,
    steps: [...toBoard, { do: "click", at: SELECT }],
  },
  {
    id: "select-key",
    screen: "Select",
    state: "The board's Team filter opened from the keyboard, on its chosen option",
    path: Path.chat,
    steps: [...toBoard, { do: "focus", at: SELECT }, { do: "press", key: "ArrowDown" }],
  },
  {
    id: "new-ticket-team-picked",
    screen: "Popover in a popover",
    state: "New ticket with a title typed, then In opened and a team pressed",
    path: Path.chat,
    steps: [
      ...toBoard,
      { do: "click", at: BoardAt.newTicket },
      { do: "wait", ms: 600 },
      { do: "click", at: '.ink-popover input[aria-label="Title"]' },
      { do: "type", text: "Board columns hold whole cards" },
      { do: "click", at: ".ink-popover .ink-chip", text: "In" },
      { do: "wait", ms: 400 },
      { do: "click", at: '.ink-popover [role^="menuitem"]', text: "# " },
    ],
  },
  {
    id: "slash-list-end",
    screen: "A list that scrolls",
    state: "The composer's slash list scrolled to its end",
    path: Path.chat,
    steps: [
      { do: "click", at: ChatAt.box },
      { do: "type", text: "/" },
      { do: "scroll", at: '[data-region="composer-commands"]', to: "end" },
    ],
  },
  {
    id: "pick-hover",
    screen: "Pick",
    state: "Comment mode armed and a block of the conversation hovered, its chip",
    path: Path.chat,
    steps: [
      { do: "press", key: "Mod+Shift+K" },
      { do: "hover", at: '[data-region="conversation"] p', nth: 1 },
    ],
  },
  {
    id: "pick-piece",
    screen: "Pick",
    state: "Comment mode armed and a block picked, which lands in the composer as a piece",
    path: Path.chat,
    steps: [
      { do: "press", key: "Mod+Shift+K" },
      { do: "click", at: '[data-region="conversation"] p', nth: 1 },
    ],
  },
];
