import { uniqBy } from "es-toolkit";
import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import { TicketTaskState, type TicketCard, type TicketTask } from "../../../../shared/types/ticket.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import type { TicketCards } from "../../../../shared/utils/ticket/card.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { Documents } from "../../../db/documents.ts";
import * as Events from "../../../db/events.ts";
import type { Caller } from "../../workstream/caller.ts";
import { TaskFiles } from "../../workstream/file.ts";

export interface TasksWritten {
  file: TaskFile;
  caller: Caller;
  tasks: TicketTask[];
  isWhole?: boolean;
}

const KIND = "ticket-tasks";

const Card = z.object({
  tasks: z.array(z.object({ name: z.string(), state: z.enum(TicketTaskState), who: z.string().optional() })),
  by: z.string().optional(),
}) satisfies z.ZodType<TicketCard>;

const nameOf = ({ name }: TicketTask): string => name.trim().toLowerCase();

const all = (): TicketCards => Object.fromEntries(Documents.all(KIND, Card).map(({ key, value }) => [key, value]));

const of = (slug: string): TicketCard => Documents.get({ kind: KIND, key: slug, schema: Card }) ?? { tasks: [] };

const writtenAt = (slug: string): number => Documents.at(KIND, slug) ?? 0;

const openTicket = (given: string): TaskFile => {
  const file = TaskFiles.openTicket(given, ", so it has no card for tasks");
  const { state } = file.task;
  if (Workstreams.closes(state)) throw new Refusal(`${file.slug} is ${state}, so its tasks stay as they are`, 2);
  return file;
};

const write = ({ file: { slug }, caller: { key }, tasks: given, isWhole = false }: TasksWritten): TicketCard => {
  const was = new Map(of(slug).tasks.map((one) => [nameOf(one), one]));
  const now = uniqBy(given, nameOf).map((one): TicketTask => {
    const before = was.get(nameOf(one));
    const isTaken = one.state === "now" && before?.state !== "now";
    const who = one.who ?? (isTaken ? key : before?.who);
    return { name: before?.name ?? one.name, state: one.state, ...filled({ who }) };
  });
  const said = new Map(now.map((one) => [nameOf(one), one]));
  const kept = isWhole ? [] : [...was].map(([name, one]) => said.get(name) ?? one);
  const added = isWhole ? now : now.filter((one) => !was.has(nameOf(one)));
  const card: TicketCard = { tasks: [...kept, ...added], ...filled({ by: key }) };
  Documents.put({ kind: KIND, key: slug, value: card });
  Events.publish({ topic: "ticket.tasks", key: slug, data: { slug } });
  return card;
};

export const TicketTasks = { all, of, openTicket, write, writtenAt };
