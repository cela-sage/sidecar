import { createHash } from "node:crypto";
import type { MentionWhere } from "../../../shared/types/history.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import type { Caller } from "../tasks/caller.ts";
import { TaskFiles } from "../tasks/file.ts";
import { TaskHistory } from "../tasks/history.ts";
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

// A message that was sent has landed, so a ticket that cannot take its note never fails the send.
const record = ({ text, caller, where, id = digest(text) }: TicketMentionInput): void => {
  const slugs = new Set(Handles.refs(text).flatMap((one) => (one.kind === "ticket" ? one.id : [])));
  if (!slugs.size) return;
  const source = sourceOf(where, id);
  try {
    for (const file of TaskFiles.all()) {
      if (!slugs.has(file.slug) || !Workstreams.isTicket(file.task)) continue;
      if (where.kind === "ticket" && where.slug === file.slug) continue;
      if (TaskHistory.read(file.slug).some((one) => one.kind === "mention" && one.source === source)) continue;
      TaskRecord.append(file, { ...TaskRecord.saidBy(caller), kind: "mention", where, source });
    }
  } catch (error) {
    console.error(`[mention] ${source}`, error);
  }
};

export const TicketMentions = { record };
