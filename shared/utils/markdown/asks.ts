import type { ElementNode } from "comark";
import { PressCards, PressProps, TICKET_ACTS } from "../press/card.ts";
import type { InkShape } from "./entry.ts";

const CHAT = ["chat"] as const;
const ACTIONS = { action: TICKET_ACTS };

const fits = (node: ElementNode): boolean => !!PressCards.cardOf(node);

export const ASKS = {
  ask: {
    acts: true,
    content: "children" as const,
    form: "block" as const,
    ink: "AskCard",
    fits,
    props: PressProps.ask,
    slash: {
      group: "Asks",
      icon: "check",
      label: "Ask",
      preview: '::ask{action="Merge it"}\nMerge the folded posts?\n::',
    },
    summary: "a yes you press, its first line the question, which answers back to its author",
    where: CHAT,
    writers: "any",
  },
  question: {
    acts: true,
    content: "children" as const,
    form: "block" as const,
    ink: "QuestionCard",
    fits,
    props: PressProps.question,
    slash: {
      group: "Asks",
      icon: "message",
      label: "Question",
      preview: "::question\nDoes the pill show every member?\n- Keep the pill\n- Every member as a row\n::",
    },
    summary: "a question and its options as a list, whose pick answers back to its author",
    where: CHAT,
    writers: "any",
  },
  "route-ask": {
    acts: true,
    content: "children" as const,
    form: "block" as const,
    ink: "AskCard",
    fits,
    props: PressProps.routeAsk,
    slash: {
      group: "Asks",
      icon: "send",
      label: "Route ask",
      preview: '::route-ask{to="cela-product"}\nThe handover.\n::',
    },
    summary: "a handover sent to an agent, team or domain on your press, or unassigned tickets as rows",
    where: CHAT,
    writers: ["EA", "DL", "SL", "AL"],
  },
  route: {
    acts: true,
    content: "atomic" as const,
    form: "block" as const,
    parent: "route-ask",
    props: PressProps.route,
    summary: "one unassigned ticket, by id or slug, and the place it goes",
    where: CHAT,
    writers: ["EA"],
  },
  "ticket-action": {
    acts: true,
    content: "children" as const,
    flags: ACTIONS,
    form: "block" as const,
    ink: "AskCard",
    fits,
    props: PressProps.ticketAction,
    slash: {
      group: "Asks",
      icon: "ticket",
      label: "Ticket action",
      preview: '::ticket-action{create in="cela-product"}\nEach agent gets a page\n::',
    },
    summary: "an action on a ticket taken on your press: create, start, decide, hire, review or close",
    where: CHAT,
    writers: "any",
  },
  action: {
    acts: true,
    content: "children" as const,
    flags: ACTIONS,
    form: "block" as const,
    parent: "ticket-action",
    props: PressProps.action,
    summary: "one action of a ticket action card",
    where: CHAT,
    writers: "any",
  },
} satisfies Record<string, InkShape>;
