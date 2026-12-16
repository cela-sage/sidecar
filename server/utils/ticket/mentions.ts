import { createHash } from "node:crypto";
import type { MentionWhere } from "../../../shared/types/workstream/history.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskHistory } from "../workstream/history.ts";
import { TaskRecord } from "../tasks/record.ts";

export interface TicketMentionInput {
  text: string;
  caller: Caller;
  where: MentionWhere;
  id?: string;
}

const digest = (text: string): string => createHash("sha256").update(text).digest("hex").slice(0, 12);

const sourceOf = (where: MentionWhere, id: string): string =>
  `${where.kind}:${where.kind === "conversation" ? where.key : where.slug}:${id}`;

const namesOf = ({ slug, task }: TaskFile): string[] =>
  [slug, task.id, ...(task.was ?? [])].flatMap((one) => (one ? one.toLowerCase() : []));

const ticketsOf = (names: Set<string>): TaskFile[] =>
  names.size
    ? TaskFiles.all().filter((file) => Workstreams.isTicket(file.task) && namesOf(file).some((one) => names.has(one)))
    : [];

const ticketsIn = (text: string): TaskFile[] =>
  ticketsOf(new Set(Handles.refs(text).flatMap((one) => (one.kind === "ticket" ? one.id.toLowerCase() : []))));

// A lead writes the slug bare or as #slug from the CLI, and a handle holds its slug as a word too, so every word is read.
const ticketsNamed = (text: string): TaskFile[] => ticketsOf(new Set(text.toLowerCase().split(/[^a-z0-9-]+/)));

// A message that was sent has landed, so a ticket that cannot take its note never fails the send.
const record = ({ text, caller, where, id = digest(text) }: TicketMentionInput): void => {
  const source = sourceOf(where, id);
  try {
    for (const file of ticketsIn(text)) {
      if (where.kind === "ticket" && where.slug === file.slug) continue;
      if (TaskHistory.read(file.slug).some((one) => one.kind === "mention" && one.source === source)) continue;
      TaskRecord.append(file, { ...TaskRecord.saidBy(caller), kind: "mention", where, source });
    }
  } catch (error) {
    console.error(`[mention] ${source}`, error);
  }
};

export const TicketMentions = { record, ticketsNamed };
