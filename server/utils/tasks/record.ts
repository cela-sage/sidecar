import * as Events from "../../db/events.ts";
import type { HistoryEntry, Said } from "../../../shared/types/workstream/history.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskHistory } from "../workstream/history.ts";

const now = (): string => new Date().toISOString();

const saidBy = (caller: Caller): Said => ({
  at: now(),
  who: caller.who,
  ...(caller.from ? { from: caller.from } : {}),
  ...(caller.by ? { by: caller.by } : {}),
  ...(caller.proposedBy ? { proposedBy: caller.proposedBy } : {}),
});

const changed = (file: TaskFile): void =>
  Events.publish({ topic: "task.changed", data: { slug: file.slug, state: file.task.state } });

const append = (file: TaskFile, entry: HistoryEntry): void => {
  TaskHistory.append(file.slug, entry);
  changed(file);
};

export const TaskRecord = { append, changed, now, saidBy };
