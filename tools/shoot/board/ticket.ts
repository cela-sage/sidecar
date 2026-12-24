import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, openBoard, Path, type StateOf } from "./at.ts";

const inTicket = ({ card, id, state, steps = [] }: StateOf & { card?: string }): ShotState => ({
  id,
  screen: "Ticket",
  state,
  path: Path.chat,
  steps: [
    ...openBoard,
    { do: "click", at: At.card, ...(card ? { text: card } : {}) },
    { do: "wait", ms: 1_500 },
    ...steps,
  ],
});

const more: Step[] = [
  { do: "click", at: `${At.ticket} button[aria-label="More"]` },
  { do: "wait", ms: 600 },
];

const pick = (name: string): Step[] => [...more, { do: "click", at: At.menuRow, text: name }, { do: "wait", ms: 400 }];

const PARENTED = "CELA-148";

export const ticket: ShotState[] = [
  inTicket({ id: "ticket", state: "A ticket open as a chat that starts with its page" }),
  inTicket({
    id: "ticket-description",
    state: "Its page open beside the talk",
    steps: [
      { do: "click", at: At.ticketPage },
      { do: "wait", ms: 1_500 },
    ],
  }),
  inTicket({
    id: "ticket-typed",
    state: "Its prompt with a message typed",
    steps: [
      { do: "click", at: `${At.ticketPrompt} textarea` },
      { do: "type", text: "What is left on this ticket?" },
    ],
  }),
  inTicket({ id: "ticket-escape", state: "Esc back to the board", steps: [{ do: "press", key: "Escape" }] }),
  inTicket({ card: "CELA-150", id: "ticket-review", state: "A ticket QA passed, waiting on your sign-off" }),
  inTicket({
    card: "CELA-150",
    id: "ticket-send-back",
    state: "Send it back pressed, so the next words say what to change",
    steps: [
      { do: "click", at: `${At.ticket} .said .ink-btn`, text: "Send it back" },
      { do: "wait", ms: 400 },
    ],
  }),
  inTicket({ card: PARENTED, id: "ticket-more", state: "The menu of a ticket that is part of another", steps: more }),
  inTicket({ card: PARENTED, id: "ticket-priority", state: "Its Priority, in the same menu", steps: pick("Priority") }),
  inTicket({ card: PARENTED, id: "ticket-team", state: "Its Team, in the same menu", steps: pick("Team") }),
  inTicket({
    card: PARENTED,
    id: "ticket-team-filtered",
    state: "Its Team with a filter typed",
    steps: [...pick("Team"), { do: "type", text: "qa" }, { do: "wait", ms: 400 }],
  }),
  inTicket({
    card: PARENTED,
    id: "ticket-team-back",
    state: "Its Team, then Back to the menu",
    steps: [...pick("Team"), { do: "click", at: At.menuRow, text: "Back" }, { do: "wait", ms: 400 }],
  }),
];
