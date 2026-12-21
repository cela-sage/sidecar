import { randomUUID } from "node:crypto";
import z from "zod";
import * as Events from "../../db/events.ts";
import { Streams } from "../../db/streams.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { CommentKind, type TicketAttachment, type TicketComment } from "../../../shared/types/ticket.ts";
import { Who, type TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Uploads } from "../attachment/upload.ts";
import { Faces } from "../conversation/list/avatar.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";

export interface AddComment {
  given: string;
  caller: Caller;
  text: string;
  kind?: CommentKind;
  attach?: string[];
}

const Attachment = z.object({
  name: z.string(),
  path: z.string(),
  src: z.string(),
  size: z.number().optional(),
});

const Stored = z.object({
  id: z.string(),
  at: z.string(),
  who: z.enum(Who),
  from: z.string().optional(),
  key: z.string().optional(),
  kind: z.enum(CommentKind).optional(),
  text: z.string(),
  attachments: z.array(Attachment).optional(),
});

const streamOf = (slug: string): string => `ticket-receipts:${slug}`;

const ticketOf = (given: string): TaskFile => {
  const file = TaskFiles.open(given);
  if (!Workstreams.isTicket(file.task)) throw new Refusal(`${file.slug} is no ticket, so it takes no comments`, 2);
  return file;
};

const stored = (slug: string): TicketComment[] => Streams.read({ stream: streamOf(slug), schema: Stored });

const read = (given: string): TicketComment[] => stored(ticketOf(given).slug);

const has = (slug: string, kind: CommentKind): boolean => stored(slug).some((one) => one.kind === kind);

const authorNameOf = ({ who, from, key }: Caller): string | undefined => {
  if (who === "YOU") return undefined;
  return (key && Faces.nameOf(key)) || from;
};

const add = async ({ given, caller, text, kind, attach = [] }: AddComment): Promise<TicketComment[]> => {
  const file = ticketOf(given);
  const said = text.trim();
  if (!said && !attach.length) throw new Refusal("a comment needs text or at least one --attach file", 2);
  const attachments: TicketAttachment[] = [];
  for (const source of attach) attachments.push(await Uploads.copyTo({ slug: file.slug, source }));
  const from = authorNameOf(caller);
  const entry: TicketComment = {
    id: randomUUID().slice(0, 8),
    at: new Date().toISOString(),
    who: caller.who,
    ...(from ? { from } : {}),
    ...(caller.key ? { key: caller.key } : {}),
    ...(kind ? { kind } : {}),
    text: said,
    ...(attachments.length ? { attachments } : {}),
  };
  Streams.append({ stream: streamOf(file.slug), body: entry });
  Events.publish({ topic: "task.changed", key: file.slug, data: { slug: file.slug, state: file.task.state } });
  return stored(file.slug);
};

export const TicketComments = { add, has, read };
