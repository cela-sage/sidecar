import type { ElementNode } from "comark";
import type z from "zod";
import { PressCards, PressProps, TICKET_ACTS } from "../press/card.ts";
import type { InkForm, InkShape } from "./entry.ts";

const ACTIONS = { action: TICKET_ACTS };

const fits = (node: ElementNode): boolean => !!PressCards.cardOf(node);

const asked = <Props extends z.ZodObject, Form extends InkForm>(
  shape: Omit<InkShape<Props>, "acts" | "form" | "where"> & { form: Form },
): InkShape<Props> & { form: Form } => ({ acts: true, where: ["chat"], ...shape });

export const ASKS = {
  ask: asked({
    content: "children",
    form: "block",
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
    writers: "any",
  }),
  question: asked({
    content: "children",
    form: "block",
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
    writers: "any",
  }),
  "route-ask": asked({
    content: "children",
    form: "block",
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
    writers: ["EA", "DL", "SL", "AL"],
  }),
  route: asked({
    content: "atomic",
    form: "block",
    parent: "route-ask",
    props: PressProps.route,
    summary: "one unassigned ticket, by id or slug, and the place it goes",
    writers: ["EA"],
  }),
  "ticket-action": asked({
    content: "children",
    flags: ACTIONS,
    form: "block",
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
    writers: "any",
  }),
  action: asked({
    content: "children",
    flags: ACTIONS,
    form: "block",
    parent: "ticket-action",
    props: PressProps.action,
    summary: "one action of a ticket action card",
    writers: "any",
  }),
} satisfies Record<string, InkShape>;
