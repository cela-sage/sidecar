import z from "zod";
import { db } from "../../db/index.ts";
import { Documents } from "../../db/documents.ts";
import { Projects } from "../../../lib/project/store.ts";
import { Stamp, type StampFields } from "../../../lib/artifact/stamp.ts";
import type { ArtifactTask } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";

const COUNTER = "ticket-counter";

const keyOf = (project: string): string => (Projects.find(project)?.token ?? project).toUpperCase();

// Never read back from the stamps, so an archived or deleted ticket's number is never given again.
const take = (key: string): string => {
  const n = (Documents.get({ kind: COUNTER, key, schema: z.number().int() }) ?? 0) + 1;
  Documents.put({ kind: COUNTER, key, value: n });
  return `${key}-${n}`;
};

export type Numbered = Pick<ArtifactTask, "id" | "was">;
type Write = (fields: Pick<StampFields, "id" | "was">) => void;

export interface TicketIdsNumberOptions {
  project: string;
  before?: string[];
  write: Write;
}

// The counter moves inside the same transaction as the write, so a write that fails gives its number back.
const number = ({ project, before = [], write }: TicketIdsNumberOptions): Numbered =>
  db().transaction(() => {
    const id = take(keyOf(project));
    write({ id, was: before.join(",") });
    return { id, ...(before.length ? { was: before } : {}) };
  });

export interface TicketIdsLandOptions {
  task: ArtifactTask;
  stamped: StampFields;
  write: Write;
}

// Only a landing numbers a ticket, so the tickets filed before ids wait for the backfill and keep their filing order.
const land = ({ task, stamped, write }: TicketIdsLandOptions): Numbered => {
  const { id, was = [] } = Stamp.ids(stamped);
  const project = task.project !== stamped.project && Workstreams.isTicket(task) ? task.project : undefined;
  if (!project || id?.startsWith(`${keyOf(project)}-`)) {
    write({});
    return Stamp.ids(stamped);
  }
  return number({ project, before: [...was, ...(id ? [id] : [])], write });
};

export const TicketIds = { land, number };
