import type { ShotState } from "../state.ts";
import { At, openBoard, Path } from "./at.ts";

const inTicket = (id: string, state: string, steps: ShotState["steps"] = []): ShotState => ({
  id,
  screen: "Ticket",
  state,
  path: Path.chat,
  steps: [...openBoard, { do: "click", at: At.card }, { do: "wait", ms: 1_500 }, ...steps],
});

const inReview = (id: string, state: string, steps: ShotState["steps"] = []): ShotState => ({
  id,
  screen: "Ticket",
  state,
  path: Path.chat,
  steps: [...openBoard, { do: "click", at: At.card, text: "CELA-150" }, { do: "wait", ms: 1_500 }, ...steps],
});

export const ticket: ShotState[] = [
  inTicket("ticket", "A ticket open beside the board, its description"),
  inTicket("ticket-comments", "Its Comments tab", [{ do: "click", at: `${At.ticket} [role="tab"]`, text: "Comments" }]),
  inTicket("ticket-activity", "Its Activity tab", [{ do: "click", at: `${At.ticket} [role="tab"]`, text: "Activity" }]),
  inTicket("ticket-tab-hover", "A tab hovered", [{ do: "hover", at: `${At.ticket} [role="tab"]`, nth: 1 }]),
  inTicket("ticket-settings", "The ticket settings popover", [
    { do: "click", at: 'button[aria-label="Ticket settings"]' },
    { do: "wait", ms: 600 },
  ]),
  inTicket("ticket-settings-hover", "Ticket settings hovered, its tooltip", [
    { do: "hover", at: 'button[aria-label="Ticket settings"]' },
  ]),
  inTicket("ticket-full-hover", "Open as a full page hovered, its tooltip", [
    { do: "hover", at: 'button[aria-label="Open as a full page"]' },
  ]),
  inTicket("ticket-close-hover", "Close hovered, its tooltip", [{ do: "hover", at: 'button[aria-label="Close ticket"]' }]),
  inTicket("ticket-id-hover", "The ticket's id hovered", [{ do: "hover", at: `${At.ticket} .id` }]),
  inTicket("ticket-ask", "The ask box focused with a question typed", [
    { do: "click", at: 'textarea[aria-label="Ask about this ticket"]' },
    { do: "type", text: "What is left on this ticket?" },
  ]),
  inTicket("ticket-model", "The ask box's model menu", [
    { do: "click", at: `${At.ticket} .ink-chip`, text: "sonnet" },
    { do: "wait", ms: 600 },
  ]),
  inTicket("ticket-block-more", "A description block's More menu", [
    { do: "hover", at: '[data-region="artifact-page"] .ProseMirror > *' },
    { do: "click", at: 'button[aria-label="More for this block"]' },
    { do: "wait", ms: 600 },
  ]),
  inTicket("ticket-escape", "Esc closes the ticket back to the board", [{ do: "press", key: "Escape" }]),
  inReview("ticket-review", "A ticket in Review with QA passed, waiting on your sign-off"),
  inReview("ticket-review-activity", "That ticket's Activity", [
    { do: "click", at: `${At.ticket} [role="tab"]`, text: "Activity" },
  ]),
];
