import z from "zod";
import { NONE, type InkShape } from "./entry.ts";

export const TICKET_ACTS = ["create", "start", "decide", "hire", "review", "close"] as const;

const Word = z.string().trim().min(1);
const CHAT = ["chat"] as const;
const ACTIONS = { action: TICKET_ACTS };

const ActionProps = {
  in: Word.optional(),
  ticket: Word.optional(),
  testing: Word.optional(),
  thread: Word.optional(),
};

export const ASKS = {
  ask: {
    acts: true,
    content: "children",
    form: "block",
    ink: "AskCard",
    props: z.strictObject({ action: Word, risk: Word.optional(), danger: z.literal(true).optional() }),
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
    content: "children",
    form: "block",
    ink: "QuestionCard",
    props: NONE,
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
    content: "children",
    form: "block",
    ink: "AskCard",
    props: z.strictObject({ to: Word.optional(), why: Word.optional() }),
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
    content: "atomic",
    form: "block",
    parent: "route-ask",
    props: z.strictObject({ ticket: Word, to: Word.optional() }),
    summary: "one unassigned ticket, by id or slug, and the place it goes",
    where: CHAT,
    writers: ["EA"],
  },
  "ticket-action": {
    acts: true,
    content: "children",
    flags: ACTIONS,
    form: "block",
    ink: "AskCard",
    props: z.strictObject({ action: z.enum(TICKET_ACTS).optional(), ...ActionProps }),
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
    content: "children",
    flags: ACTIONS,
    form: "block",
    parent: "ticket-action",
    props: z.strictObject({ action: z.enum(TICKET_ACTS), ...ActionProps }),
    summary: "one action of a ticket action card",
    where: CHAT,
    writers: "any",
  },
} satisfies Record<string, InkShape>;
