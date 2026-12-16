import type { ShotState } from "../state.ts";
import { At, openBoard, Path, type StateOf } from "./at.ts";

const inTicket = ({ id, state, steps = [] }: StateOf): ShotState => ({
  id,
  screen: "Ticket",
  state,
  path: Path.chat,
  steps: [...openBoard, { do: "click", at: At.card }, { do: "wait", ms: 1_500 }, ...steps],
});

const inReview = ({ id, state, steps = [] }: StateOf): ShotState => ({
  id,
  screen: "Ticket",
  state,
  path: Path.chat,
  steps: [...openBoard, { do: "click", at: At.card, text: "CELA-150" }, { do: "wait", ms: 1_500 }, ...steps],
});

const inParented = ({ id, state, steps = [] }: StateOf): ShotState => ({
  id,
  screen: "Ticket",
  state,
  path: Path.chat,
  steps: [
    ...openBoard,
    { do: "click", at: At.card, text: "CELA-148" },
    { do: "wait", ms: 1_500 },
    { do: "click", at: 'button[aria-label="Ticket settings"]' },
    { do: "wait", ms: 600 },
    ...steps,
  ],
});

export const ticket: ShotState[] = [
  inParented({ id: "ticket-settings-parented", state: "The settings of a ticket that is part of another" }),
  inParented({
    id: "ticket-settings-priority",
    state: "Its Priority picked, the pick inside the same menu",
    steps: [{ do: "click", at: '[role^="menuitem"]', text: "Priority" }],
  }),
  inParented({
    id: "ticket-settings-team",
    state: "Its Team picked, the filter and the teams",
    steps: [{ do: "click", at: '[role^="menuitem"]', text: "Team" }],
  }),
  inTicket({ id: "ticket", state: "A ticket open beside the board, its description" }),
  inTicket({
    id: "ticket-comments",
    state: "Its Comments tab",
    steps: [{ do: "click", at: `${At.ticket} [role="tab"]`, text: "Comments" }],
  }),
  inTicket({
    id: "ticket-activity",
    state: "Its Activity tab",
    steps: [{ do: "click", at: `${At.ticket} [role="tab"]`, text: "Activity" }],
  }),
  inTicket({
    id: "ticket-tab-hover",
    state: "A tab hovered",
    steps: [{ do: "hover", at: `${At.ticket} [role="tab"]`, nth: 1 }],
  }),
  inTicket({
    id: "ticket-settings",
    state: "The ticket settings popover",
    steps: [
      { do: "click", at: 'button[aria-label="Ticket settings"]' },
      { do: "wait", ms: 600 },
    ],
  }),
  inTicket({
    id: "ticket-settings-hover",
    state: "Ticket settings hovered, its tooltip",
    steps: [{ do: "hover", at: 'button[aria-label="Ticket settings"]' }],
  }),
  inTicket({
    id: "ticket-full-hover",
    state: "Open as a full page hovered, its tooltip",
    steps: [{ do: "hover", at: 'button[aria-label="Open as a full page"]' }],
  }),
  inTicket({
    id: "ticket-close-hover",
    state: "Close hovered, its tooltip",
    steps: [{ do: "hover", at: 'button[aria-label="Close ticket"]' }],
  }),
  inTicket({
    id: "ticket-id-hover",
    state: "The ticket's id hovered",
    steps: [{ do: "hover", at: `${At.ticket} .id` }],
  }),
  inTicket({
    id: "ticket-ask",
    state: "The ask box focused with a question typed",
    steps: [
      { do: "click", at: 'textarea[aria-label="Ask about this ticket"]' },
      { do: "type", text: "What is left on this ticket?" },
    ],
  }),
  inTicket({
    id: "ticket-model",
    state: "The ask box's model menu",
    steps: [
      { do: "click", at: `${At.ticket} .ink-chip`, text: "sonnet" },
      { do: "wait", ms: 600 },
    ],
  }),
  inTicket({
    id: "ticket-block-more",
    state: "A description block's More menu",
    steps: [
      { do: "hover", at: '[data-region="artifact-page"] .ProseMirror > *' },
      { do: "click", at: 'button[aria-label="More for this block"]' },
      { do: "wait", ms: 600 },
    ],
  }),
  inTicket({
    id: "ticket-escape",
    state: "Esc closes the ticket back to the board",
    steps: [{ do: "press", key: "Escape" }],
  }),
  inReview({ id: "ticket-review", state: "A ticket in Review with QA passed, waiting on your sign-off" }),
  inReview({
    id: "ticket-review-activity",
    state: "That ticket's Activity",
    steps: [{ do: "click", at: `${At.ticket} [role="tab"]`, text: "Activity" }],
  }),
  inParented({
    id: "ticket-settings-priority-back",
    state: "Priority's pick, then Back to the settings",
    steps: [
      { do: "click", at: '[role^="menuitem"]', text: "Priority" },
      { do: "wait", ms: 400 },
      { do: "click", at: '[role^="menuitem"]', text: "Back" },
      { do: "wait", ms: 400 },
    ],
  }),
  inParented({
    id: "ticket-settings-team-back",
    state: "The team pick, then Back to the settings",
    steps: [
      { do: "click", at: '[role^="menuitem"]', text: "Team" },
      { do: "wait", ms: 400 },
      { do: "click", at: '[role^="menuitem"]', text: "Back" },
      { do: "wait", ms: 400 },
    ],
  }),
  inParented({
    id: "ticket-settings-team-filtered",
    state: "The team pick with a filter typed",
    steps: [
      { do: "click", at: '[role^="menuitem"]', text: "Team" },
      { do: "wait", ms: 400 },
      { do: "type", text: "qa" },
      { do: "wait", ms: 400 },
    ],
  }),
  {
    id: "ticket-block-colours",
    screen: "Ticket",
    state: "A backlog ticket's description in Edit, its colours open",
    path: Path.chat,
    steps: [
      { do: "click", at: At.projectChip },
      { do: "click", at: '[aria-label="Projects"] [role="menuitemradio"]', nth: 0 },
      { do: "wait", ms: 800 },
      ...openBoard,
      { do: "click", at: At.card, text: "MF-25" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: ".ink-btn", text: "Edit" },
      { do: "wait", ms: 800 },
      { do: "click", at: 'button[aria-label="Colour the selection"]' },
      { do: "wait", ms: 400 },
    ],
  },
];
