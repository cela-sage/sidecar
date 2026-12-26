import type { TaskFile, TaskState } from "../../../shared/types/workstream/state.ts";
import { andList } from "../../../shared/utils/text.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { EventSweep } from "../event/index.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskLane } from "../workstream/lane.ts";

const WAITING: TaskState[] = ["backlog", "todo"];
const STARTED: TaskState[] = ["running", "blocked", "waiting", "review", "finished", "archived"];
const SWEEP: Caller = { who: "YOU", by: "sidecar" };

const named = (slugs: string[]): string => `${slugs.length < 2 ? "subtask" : "subtasks"} ${andList(slugs)}`;

const childrenOf = (files: TaskFile[], slug: string): TaskFile[] =>
  files.filter(({ task }) => Workstreams.isTicket(task) && task.parent === slug);

const parentsOf = (files: TaskFile[]): Set<string> =>
  new Set(files.flatMap(({ task }) => (Workstreams.isTicket(task) && task.parent ? [task.parent] : [])));

const isAre = (slugs: string[]): string => (slugs.length < 2 ? "is" : "are");

const move = (parent: TaskFile, to: { state: TaskState; reason: string }): Promise<TaskFile> =>
  TaskLane.state({ given: parent.slug, caller: SWEEP, ...to });

// Each child had its own review, so the parent is moved as the user and lands in finished with no step of its own, and it reopens when a child does.
const follow = async (parent: TaskFile, children: TaskFile[]): Promise<void> => {
  const { state } = parent.task;
  if (!children.length || Workstreams.isArchived(state)) return;
  const open = children.filter(({ task }) => !Workstreams.closes(task.state)).map(({ slug }) => slug);
  if (state === "finished") {
    if (open.length)
      await move(parent, { state: "running", reason: `Its ${named(open)} ${isAre(open)} not finished.` });
    return;
  }
  const slugs = children.map(({ slug }) => slug);
  if (!open.length) {
    const isSigned = children.every(({ task }) => Workstreams.isArchived(task.state));
    await move(parent, {
      state: "finished",
      reason: `Its ${named(slugs)} ${isAre(slugs)} ${isSigned ? "signed off" : "finished"}.`,
    });
    return;
  }
  const started = children.filter(({ task }) => STARTED.includes(task.state)).map(({ slug }) => slug);
  if (WAITING.includes(state) && started.length)
    await move(parent, { state: "running", reason: `Its ${named(started)} started.` });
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

const sweep = EventSweep.of({
  topics: ["task.changed"],
  run: followAll,
  failure: "[parents] could not sweep the parents of subtasks",
});

export const ParentSweep = { parentsOf, sweep };
