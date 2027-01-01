import type { ElementNode } from "comark";
import type z from "zod";
import { ButtonProps, PressButtons } from "../press/button.ts";
import { PressCards, PressProps, TICKET_ACTS } from "../press/card.ts";
import type { InkForm, InkShape } from "./entry.ts";
import { PartsTold } from "./told.ts";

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
    example: '::ask{action="Merge it"}\nMerge the folded posts?\n::',
    props: PressProps.ask,
    slash: {
      group: "Asks",
      icon: "check",
      label: "Ask",
    },
    summary: "a yes you press, its first line the question, which answers back to its author",
    writers: "any",
  }),
  button: asked({
    ...PartsTold.PARTS.button,
    content: "text",
    form: "block",
    fits: (node) => !!PressButtons.buttonOf(node),
    props: ButtonProps,
    writers: "any",
  }),
  question: asked({
    content: "children",
    form: "block",
    ink: "QuestionCard",
    fits,
    example: "::question\nDoes the pill show every member?\n- Keep the pill\n- Every member as a row\n::",
    props: PressProps.question,
    slash: {
      group: "Asks",
      icon: "message",
      label: "Question",
    },
    summary: "a question and its options as a list, whose pick answers back to its author",
    writers: "any",
  }),
  "route-ask": asked({
    content: "children",
    form: "block",
    ink: "AskCard",
    fits,
    example: '::route-ask{to="fernway-product"}\nThe handover.\n::',
    props: PressProps.routeAsk,
    slash: {
      group: "Asks",
      icon: "send",
      label: "Route ask",
    },
    summary: "a handover sent to an agent, team or domain on your press, or tickets that no domain has yet as rows",
    writers: ["PL", "DL", "AL"],
  }),
  route: asked({
    content: "atomic",
    form: "block",
    parent: "route-ask",
    props: PressProps.route,
    summary: "one ticket that no domain has yet, by id or slug, and the place it goes",
    writers: ["PL"],
  }),
  "ticket-action": asked({
    content: "children",
    flags: ACTIONS,
    form: "block",
    ink: "AskCard",
    fits,
    example: '::ticket-action{create in="fernway-product"}\nEach agent gets a page\n::',
    props: PressProps.ticketAction,
    slash: {
      group: "Asks",
      icon: "ticket",
      label: "Ticket action",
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
