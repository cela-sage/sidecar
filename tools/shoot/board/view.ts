import type { ShotState } from "../state.ts";
import { At, openBoard, Path } from "./at.ts";

const board = (id: string, state: string, steps: ShotState["steps"] = []): ShotState => ({
  id,
  screen: "Board",
  state,
  path: Path.chat,
  steps: [...openBoard, ...steps],
});

export const view: ShotState[] = [
  board("board", "The project's board"),
  board("board-card-hover", "A card hovered", [{ do: "hover", at: At.card }]),
  board("board-card-focus", "A card focused from the keyboard", [{ do: "focus", at: At.card }]),
  board("board-review-card-hover", "A card that waits on a sign-off, hovered", [
    { do: "hover", at: At.card, text: "CELA-150" },
  ]),
  board("board-team-filter", "The Team filter opened", [{ do: "click", at: At.filter }]),
  board("board-domain-filter", "The Domain filter opened", [{ do: "click", at: At.filter, nth: 1 }]),
  board("board-filter-hover", "The Team filter hovered", [{ do: "hover", at: At.filter }]),
  board("board-filter-focus", "The Team filter focused", [{ do: "focus", at: At.filter }]),
  board("board-needs-you", "Needs you pressed, so only what waits on you shows", [
    { do: "click", at: '[data-region="board"] .bar .ink-chip', text: "Needs you" },
    { do: "wait", ms: 600 },
  ]),
  board("board-new-ticket-hover", "New ticket hovered", [{ do: "hover", at: At.newTicket }]),
  board("board-new-ticket", "The New ticket popover", [
    { do: "click", at: At.newTicket },
    { do: "wait", ms: 600 },
  ]),
  board("board-new-ticket-typed", "The New ticket popover with a title typed", [
    { do: "click", at: At.newTicket },
    { do: "wait", ms: 600 },
    { do: "type", text: "Board columns hold whole cards" },
  ]),
  board("board-new-ticket-key", "N opens the New ticket popover", [
    { do: "press", key: "n" },
    { do: "wait", ms: 600 },
  ]),
  board("board-done-more-hover", "The Done column's count of the rest, hovered", [{ do: "hover", at: At.doneMore }]),
  board("board-done-open", "The Done column opened to every ticket", [
    { do: "click", at: At.doneMore },
    { do: "wait", ms: 600 },
  ]),
  board("board-scrolled", "The board scrolled sideways to Done, its last column", [
    { do: "hover", at: '[data-region="board"] .column', nth: 4 },
    { do: "wait", ms: 600 },
  ]),
];
