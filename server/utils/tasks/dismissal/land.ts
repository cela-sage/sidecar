import { RuleStore } from "../../../../lib/rule/store.ts";
import type { DismissKind, DismissRow } from "../../../../shared/types/asks.ts";
import { errorText } from "../../../../lib/text.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { andList, does, plural } from "../../../../shared/utils/text.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import * as Events from "../../../db/events.ts";
import { removeSession } from "../../conversation/process/removal.ts";
import { Projects } from "../../project/index.ts";
import type { Caller } from "../../workstream/caller.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { TaskLane } from "../../workstream/lane.ts";
import { TaskTrash } from "../../workstream/trash.ts";
import { DismissTargets } from "./targets.ts";

export interface DismissLanding {
  kind: DismissKind;
  rows: DismissRow[];
  removed: string[];
  onStep?: (rows: DismissRow[], removed: string[]) => void;
}

export interface DismissLanded {
  rows: DismissRow[];
  removed: string[];
  names: string[];
  failed?: string;
}

const OWNER: Caller = { who: "YOU" };
const NOUNS: Record<DismissKind, string> = {
  team: "conversation",
  domain: "lead",
  agent: "conversation",
  project: "conversation",
};

const archive = async (slug: string): Promise<void> => {
  await TaskLane.dismiss({ given: slug, caller: OWNER });
};

// Lanes archive while the project exists, then go to the trash, so a project onboarded again gets their slugs.
const endProject = async (key: string): Promise<void> => {
  const open = TaskFiles.all().filter((one) => one.task.project === key && !Workstreams.isArchived(one.task.state));
  for (const file of open.filter((one) => !Workstreams.isDomain(one.task))) await archive(file.slug);
  for (const file of open.filter((one) => Workstreams.isDomain(one.task)))
    await TaskLane.dismissDomain({ given: file.slug, caller: OWNER });
  for (const file of TaskFiles.all().filter((one) => one.task.project === key)) TaskTrash.trash(file);
  TaskTrash.trashRules(key, RuleStore.folderOf(key));
  Projects.remove(key);
  Events.publish({ topic: "projects.changed", key: "", data: {} });
};

const LAND: Record<DismissKind, (slug: string) => Promise<void>> = {
  team: archive,
  domain: async (slug) => {
    await TaskLane.dismissDomain({ given: slug, caller: OWNER });
  },
  agent: async () => undefined,
  project: endProject,
};

const saidOf = (kind: DismissKind, { rows, names }: Pick<DismissLanded, "rows" | "names">): string => {
  const gone = names.length ? `${andList(names)} ${does(names.length, "is")} removed` : "";
  if (kind === "agent") return gone || "nothing was removed";
  const labels = rows.filter((one) => one.isDone).map((one) => one.name);
  const done = `${andList(labels)} ${does(labels.length, "is")} dismissed and archived`;
  return gone ? `${done}, and ${gone}` : done;
};

const doneSub = (kind: DismissKind, { goes }: DismissRow): string => {
  if (kind === "agent") return "removed";
  return goes.length ? `archived, its ${plural(goes.length, NOUNS[kind])} removed` : "archived";
};

const tell = ({ kind, row: { goes, key }, why }: { kind: DismissKind; row: DismissRow; why?: string }): void => {
  const state = why ? "stopped" : "started";
  Events.publish({ topic: "dismissal.changed", key, data: { kind, target: key, goes, state, ...filled({ why }) } });
};

const removeRows = async ({ kind, rows, removed: before, onStep }: DismissLanding): Promise<DismissLanded> => {
  let removed = [...before];
  let now = rows;
  const names: string[] = [];
  const swap = (row: DismissRow): DismissRow[] => now.map((one) => (one.key === row.key ? row : one));
  for (const row of rows.filter((one) => !one.gone)) {
    tell({ kind, row });
    for (const key of row.goes.filter((one) => !removed.includes(one))) {
      const [name = key] = DismissTargets.namesOf([key]);
      const outcome = await removeSession(key);
      if (outcome.refused) {
        const left = row.goes.filter((one) => !removed.includes(one)).length;
        now = swap({ ...row, sub: `${left} of its ${plural(row.goes.length, NOUNS[kind])} left` });
        const failed = `${name} did not stop: ${outcome.refused}, so ${row.name} stays until the rest go`;
        tell({ kind, row, why: failed });
        return { rows: now, removed, names, failed };
      }
      removed = [...removed, key];
      names.push(name);
      onStep?.(now, removed);
    }
    await LAND[kind](row.key).catch((error: unknown) => {
      tell({ kind, row, why: errorText(error) });
      throw error;
    });
    now = swap({ ...row, gone: doneSub(kind, row), isDone: true });
    onStep?.(now, removed);
  }
  return { rows: now, removed, names };
};

export const DismissLand = { remove: removeRows, saidOf };
