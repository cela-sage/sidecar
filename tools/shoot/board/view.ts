import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, openBoard, Path, type StateOf } from "./at.ts";

const board = ({ id, state, steps = [] }: StateOf): ShotState => ({
  id,
  screen: "Board",
  state,
  path: Path.chat,
  steps: [...openBoard, ...steps],
});

const write: Step[] = [
  { do: "click", at: At.newTicket },
  { do: "wait", ms: 600 },
];

export const view: ShotState[] = [
  board({ id: "board", state: "The project's board" }),
  board({ id: "board-card-hover", state: "A card hovered", steps: [{ do: "hover", at: At.card }] }),
  board({ id: "board-card-focus", state: "A card focused from the keyboard", steps: [{ do: "focus", at: At.card }] }),
  board({ id: "board-new-ticket-hover", state: "New ticket hovered", steps: [{ do: "hover", at: At.newTicket }] }),
  board({ id: "board-new-ticket", state: "A new card open in Next", steps: write }),
  board({
    id: "board-new-ticket-typed",
    state: "The new card with a title typed",
    steps: [...write, { do: "type", text: "Board columns hold whole cards" }],
  }),
  board({
    id: "board-new-ticket-key",
    state: "N opens the new card",
    steps: [
      { do: "press", key: "n" },
      { do: "wait", ms: 600 },
    ],
  }),
  board({
    id: "board-new-ticket-left",
    state: "The new card, then esc",
    steps: [...write, { do: "press", key: "Escape" }],
  }),
  board({
    id: "board-done-open",
    state: "Done opened to every ticket",
    steps: [
      { do: "click", at: At.doneMore },
      { do: "wait", ms: 600 },
    ],
  }),
  {
    id: "board-of-a-domain",
    screen: "Board",
    state: "A domain's tickets alone, from its channel's More menu",
    path: Path.chat,
    steps: [
      { do: "click", at: At.treeName, text: "Product" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: `${At.channel} button[aria-label="More"]` },
      { do: "wait", ms: 400 },
      { do: "click", at: At.menuRow, text: "Tickets" },
      { do: "wait", ms: 1_500 },
    ],
  },
];
