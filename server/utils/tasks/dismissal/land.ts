import { RuleStore } from "../../../../lib/rule/store.ts";
import type { DismissKind, DismissRow } from "../../../../shared/types/asks.ts";
import type { DismissalChanged } from "../../../../shared/types/events.ts";
import { errorText } from "../../../../lib/text.ts";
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

const LAND: Record<DismissKind, (row: DismissRow) => Promise<void>> = {
  team: ({ key }) => archive(key),
  domain: async ({ key, teams = [] }) => {
    for (const team of teams) await archive(team.key);
    await TaskLane.dismissDomain({ given: key, caller: OWNER });
  },
  agent: async () => undefined,
  project: ({ key }) => endProject(key),
};

const saidOf = (kind: DismissKind, { rows, names }: Pick<DismissLanded, "rows" | "names">): string => {
  const gone = names.length ? `${andList(names)} ${does(names.length, "is")} removed` : "";
  if (kind === "agent") return gone || "nothing was removed";
  const labels = rows
    .filter((one) => one.isDone)
    .flatMap(({ name, teams = [] }) => [name, ...teams.map((one) => one.name)]);
  const done = `${andList(labels)} ${does(labels.length, "is")} dismissed and archived`;
  return gone ? `${done}, and ${gone}` : done;
};

const doneSub = (kind: DismissKind, { goes }: DismissRow): string => {
  if (kind === "agent") return "removed";
  return goes.length ? `archived, its ${plural(goes.length, "conversation")} removed` : "archived";
};

interface Telling extends Pick<DismissalChanged, "kind" | "state" | "why"> {
  row: DismissRow;
}

const tell = ({ row, ...said }: Telling): void => {
  const { goes, key, name, teams = [] } = row;
  const data = { ...said, target: key, name, goes, teams: teams.map((one) => one.key) };
  Events.publish({ topic: "dismissal.changed", key, data });
};

const removeRows = async ({ kind, rows, removed: before, onStep }: DismissLanding): Promise<DismissLanded> => {
  let removed = [...before];
  let now = rows;
  const names: string[] = [];
  const swap = (row: DismissRow): DismissRow[] => now.map((one) => (one.key === row.key ? row : one));
  for (const row of rows.filter((one) => !one.gone)) {
    tell({ kind, row, state: "started" });
    for (const key of row.goes.filter((one) => !removed.includes(one))) {
      const [name = key] = DismissTargets.namesOf([key]);
      const outcome = await removeSession(key);
      if (outcome.refused) {
        const left = row.goes.filter((one) => !removed.includes(one)).length;
        now = swap({ ...row, sub: `${left} of its ${plural(row.goes.length, "conversation")} left` });
        const failed = `${name} did not stop: ${outcome.refused}, so ${row.name} stays until the rest go`;
        tell({ kind, row, state: "stopped", why: failed });
        return { rows: now, removed, names, failed };
      }
      removed = [...removed, key];
      names.push(name);
      onStep?.(now, removed);
    }
    await LAND[kind](row).catch((error: unknown) => {
      tell({ kind, row, state: "stopped", why: errorText(error) });
      throw error;
    });
    tell({ kind, row, state: "done" });
    now = swap({ ...row, gone: doneSub(kind, row), isDone: true });
    onStep?.(now, removed);
  }
  return { rows: now, removed, names };
};

export const DismissLand = { remove: removeRows, saidOf };
