import z from "zod";
import { filled } from "../../../../shared/utils/filled.ts";
import { Documents } from "../../../db/documents.ts";
import { TicketTasks } from "../../ticket/card/tasks.ts";
import { Moves } from "../list/move.ts";

const KIND = "assignment";

const Assigned = z.object({
  from: z.string(),
  by: z.string(),
  at: z.string(),
  ticket: z.string().optional(),
});
export type Assigned = z.infer<typeof Assigned>;

export interface Assigning extends Omit<Assigned, "at"> {
  to: string;
}

export interface TicketChat {
  key: string;
  ticket: string;
}

interface Chat {
  last: string;
  ticket?: string;
  isFirst: boolean;
}

const begin = ({ to, from, by, ticket }: Assigning): void =>
  Documents.put({ kind: KIND, key: to, value: { from, by, at: new Date().toISOString(), ...filled({ ticket }) } });

const of = (key: string): Assigned | undefined => Documents.get({ kind: KIND, key, schema: Assigned });

/** One chat for each job an agent had, the newest first, since a clear or a move stays inside the job it happened in. */
const chatsOf = (given: string): Chat[] => {
  const chats: Chat[] = [];
  let last: string | undefined = Moves.latest(given);
  while (last && !chats.some((one) => one.last === last)) {
    const start: Assigned | undefined = Moves.before(last).flatMap((key) => of(key) ?? [])[0];
    chats.push({ last, isFirst: !start, ...filled({ ticket: start?.ticket }) });
    last = start?.from;
  }
  return chats;
};

// The card of a ticket names whom it was handed to, which the chat that came before any new job knows nothing of.
const chatOn = ({ key, ticket }: TicketChat): string | undefined =>
  chatsOf(key).find(
    (one) => one.ticket === ticket || (one.isFirst && TicketTasks.of(ticket).builder === Moves.latest(key)),
  )?.last;

/** The tickets of the job its chat is on. Before any new job, only their cards tell who was handed them. */
const ticketsOn = (key: string): string[] => {
  const [now] = chatsOf(key);
  if (!now) return [];
  if (now.ticket) return [now.ticket];
  return now.isFirst
    ? Object.entries(TicketTasks.all()).flatMap(([slug, card]) => (card?.builder === now.last ? [slug] : []))
    : [];
};

const name = ({ key, ticket }: TicketChat): void => {
  const [at] = Moves.before(key).filter((one) => of(one));
  const job = at && of(at);
  if (job && !job.ticket) Documents.put({ kind: KIND, key: at, value: { ...job, ticket } });
};

const earlierOf = (key: string): string[] =>
  chatsOf(key)
    .slice(1)
    .map(({ last }) => last);

export const AssignmentBook = { begin, chatOn, earlierOf, name, of, ticketsOn };
