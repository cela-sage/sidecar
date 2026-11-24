import * as Events from "../../db/events.ts";
import type { Topic } from "../../../shared/types/events.ts";
import type { TaskFile, TaskState } from "../../../shared/types/task.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import type { Caller } from "../tasks/caller.ts";
import { TaskFiles } from "../tasks/file.ts";
import { TaskLane } from "../tasks/lane.ts";

const TOPICS: Topic[] = ["task.changed"];
const WAITING: TaskState[] = ["backlog", "todo"];
const STARTED: TaskState[] = ["running", "blocked", "waiting", "review", "finished", "archived"];
const SWEEP: Caller = { who: "YOU", by: "sidecar" };

let offset: number | undefined;

const named = (slugs: string[]): string =>
  slugs.length < 2 ? `subtask ${slugs[0] ?? ""}` : `subtasks ${slugs.slice(0, -1).join(", ")} and ${slugs.at(-1)}`;

const childrenOf = (files: TaskFile[], slug: string): TaskFile[] =>
  files.filter(({ task }) => Workstreams.isTicket(task) && task.parent === slug);

const parentsOf = (files: TaskFile[]): Set<string> =>
  new Set(files.flatMap(({ task }) => (Workstreams.isTicket(task) && task.parent ? [task.parent] : [])));

// Each child had its own review, so the parent is moved as the user and lands in finished with no step of its own.
const follow = async (parent: TaskFile, children: TaskFile[]): Promise<void> => {
  const { state } = parent.task;
  if (!children.length || Workstreams.closes(state)) return;
  const slugs = children.map(({ slug }) => slug);
  if (children.every(({ task }) => Workstreams.isArchived(task.state))) {
    await TaskLane.state({
      given: parent.slug,
      caller: SWEEP,
      state: "finished",
      reason: `Its ${named(slugs)} ${slugs.length < 2 ? "is" : "are"} signed off.`,
    });
    return;
  }
  const started = children.filter(({ task }) => STARTED.includes(task.state));
  if (!WAITING.includes(state) || !started.length) return;
  await TaskLane.state({
    given: parent.slug,
    caller: SWEEP,
    state: "running",
    reason: `Its ${named(started.map(({ slug }) => slug))} started.`,
  });
};

const followAll = async (): Promise<void> => {
  const files = TaskFiles.all();
  for (const slug of parentsOf(files)) {
    const parent = files.find((one) => one.slug === slug);
    if (!parent) continue;
    await follow(parent, childrenOf(files, slug)).catch((error: unknown) =>
      console.error(`[parents] ${slug} could not follow its subtasks`, error),
    );
  }
};

const sweep = async (): Promise<void> => {
  const isFirst = !offset;
  const slice = Events.read((offset ??= Events.end()), TOPICS);
  offset = slice.offset;
  if (!isFirst && !slice.events.length) return;
  await followAll();
};

export const ParentSweep = { parentsOf, sweep };
