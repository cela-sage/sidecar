import type { ShotState } from "../state.ts";
import { At, openBoard, Path, type StateOf } from "./at.ts";

const board = ({ id, state, steps = [] }: StateOf): ShotState => ({
  id,
  screen: "Board",
  state,
  path: Path.chat,
  steps: [...openBoard, ...steps],
});

export const view: ShotState[] = [
  board({ id: "board", state: "The project's board" }),
  board({ id: "board-card-hover", state: "A card hovered", steps: [{ do: "hover", at: At.card }] }),
  board({ id: "board-card-focus", state: "A card focused from the keyboard", steps: [{ do: "focus", at: At.card }] }),
  board({
    id: "board-review-card-hover",
    state: "A card that waits on a sign-off, hovered",
    steps: [{ do: "hover", at: At.card, text: "CELA-150" }],
  }),
  board({ id: "board-team-filter", state: "The Team filter opened", steps: [{ do: "click", at: At.filter }] }),
  board({
    id: "board-domain-filter",
    state: "The Domain filter opened",
    steps: [{ do: "click", at: At.filter, nth: 1 }],
  }),
  board({ id: "board-filter-hover", state: "The Team filter hovered", steps: [{ do: "hover", at: At.filter }] }),
  board({ id: "board-filter-focus", state: "The Team filter focused", steps: [{ do: "focus", at: At.filter }] }),
  board({
    id: "board-needs-you",
    state: "Needs you pressed, so only what waits on you shows",
    steps: [
      { do: "click", at: '[data-region="board"] .bar .ink-chip', text: "Needs you" },
      { do: "wait", ms: 600 },
    ],
  }),
  board({ id: "board-new-ticket-hover", state: "New ticket hovered", steps: [{ do: "hover", at: At.newTicket }] }),
  board({
    id: "board-new-ticket",
    state: "The New ticket popover",
    steps: [
      { do: "click", at: At.newTicket },
      { do: "wait", ms: 600 },
    ],
  }),
  board({
    id: "board-new-ticket-team",
    state: "The New ticket popover, its team pick open",
    steps: [
      { do: "click", at: At.newTicket },
      { do: "wait", ms: 600 },
      { do: "click", at: ".ink-chip", text: "In" },
      { do: "wait", ms: 400 },
    ],
  }),
  board({
    id: "board-new-ticket-typed",
    state: "The New ticket popover with a title typed",
    steps: [
      { do: "click", at: At.newTicket },
      { do: "wait", ms: 600 },
      { do: "type", text: "Board columns hold whole cards" },
    ],
  }),
  board({
    id: "board-new-ticket-key",
    state: "N opens the New ticket popover",
    steps: [
      { do: "press", key: "n" },
      { do: "wait", ms: 600 },
    ],
  }),
  board({
    id: "board-done-more-hover",
    state: "The Done column's count of the rest, hovered",
    steps: [{ do: "hover", at: At.doneMore }],
  }),
  board({
    id: "board-done-open",
    state: "The Done column opened to every ticket",
    steps: [
      { do: "click", at: At.doneMore },
      { do: "wait", ms: 600 },
    ],
  }),
  board({
    id: "board-scrolled",
    state: "The board scrolled sideways to Done, its last column",
    steps: [
      { do: "hover", at: '[data-region="board"] .column', nth: 4 },
      { do: "wait", ms: 600 },
    ],
  }),
  board({
    id: "board-new-ticket-cancel",
    state: "New ticket opened, then Cancel pressed",
    steps: [
      { do: "click", at: At.newTicket },
      { do: "wait", ms: 600 },
      { do: "click", at: ".ink-btn", text: "Cancel" },
      { do: "wait", ms: 600 },
    ],
  }),
  board({
    id: "board-new-ticket-bug",
    state: "New ticket with Bug pressed",
    steps: [
      { do: "click", at: At.newTicket },
      { do: "wait", ms: 600 },
      { do: "click", at: ".new-row button", text: "Bug" },
    ],
  }),
  board({
    id: "board-team-filtered",
    state: "The board filtered to one team",
    steps: [
      { do: "click", at: At.filter },
      { do: "wait", ms: 400 },
      { do: "click", at: '[role="option"], [role^="menuitem"]', nth: 1 },
      { do: "wait", ms: 800 },
    ],
  }),
  {
    id: "project-menu-change",
    screen: "Title bar",
    state: "The project menu, then Change, which opens the quick prompt on Chief of Staff",
    path: Path.chat,
    steps: [
      { do: "click", at: At.projectChip },
      { do: "wait", ms: 400 },
      { do: "click", at: '[role^="menuitem"]', text: "Change" },
      { do: "wait", ms: 600 },
    ],
  },
];
