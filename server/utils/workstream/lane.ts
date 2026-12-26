import { Refusal } from "../../../lib/refusal.ts";
import type { TaskFile, TaskState, Tester } from "../../../shared/types/workstream/state.ts";
import { Seated, type NamedWork } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import { Domains } from "../project/domain.ts";
import { TaskFiles, type NewTask } from "./file.ts";
import { Renames } from "../tasks/renames.ts";
import { TaskRecord } from "../tasks/record.ts";
import { Reviews } from "../ticket/review.ts";
import { Tickets } from "../ticket/fields.ts";
import { TaskTrash } from "./trash.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { removeSession } from "../conversation/process/removal.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { SidecarConfig } from "../../../lib/config.ts";

export interface StateInput {
  given: string;
  caller: Caller;
  state: TaskState;
  reason?: string;
  on?: string;
  testing?: Tester[];
}

export interface DescribeInput {
  given: string;
  caller: Caller;
  description: string;
}

export interface DismissInput {
  given: string;
  caller: Caller;
}

export interface CreateInput extends NewTask {
  caller: Caller;
}

const { append: record, changed, saidBy } = TaskRecord;

export interface LaneReachedOptions {
  was: TaskState;
  asked: TaskState;
  caller: Caller;
}

// Archived is the user's mark, so a lead asking for it files the workstream finished and never undoes a mark they gave.
const reached = ({ was, asked, caller }: LaneReachedOptions): TaskState => {
  if (!Workstreams.isArchived(asked) || caller.who === "YOU") return asked;
  return Workstreams.isArchived(was) ? was : "finished";
};

// Landing waits on git, so the stamp is read again before the write and a change made meanwhile survives.
const state = async ({ given, caller, state: asked, reason, on, testing }: StateInput): Promise<TaskFile> => {
  const opened = TaskFiles.open(given);
  if (asked === "todo") Tickets.demandTodo({ file: opened, caller, ...filled({ testing }) });
  const tested = testing && ["review", "todo"].includes(asked) ? { testing } : {};
  if (asked === "review" && testing) Tickets.demandTesters({ file: opened, caller });
  if (Workstreams.isDomain(opened.task) && Workstreams.closes(asked))
    throw new Refusal(`${opened.slug} is a domain, so it never closes`, 2);
  if (Workstreams.isPermanent(opened.task) && Workstreams.closes(asked))
    throw new Refusal(`${opened.slug} is permanent, so it never closes. Say what you finished in its channel`, 2);
  if (asked === "waiting" && !reason) throw new Refusal("waiting needs --reason, what the task waits for", 2);
  if (!opened.task.project && asked !== "unassigned")
    throw new Refusal(
      `${opened.slug} is on no project, so it cannot be ${asked}. Give it one: sidecar task ${opened.slug} assign <project>`,
      2,
    );
  if (caller.who === "UNSEATED" && (Workstreams.isArchived(asked) || Workstreams.isArchived(opened.task.state)))
    throw TaskCaller.seatless(`archiving ${opened.slug} or bringing it back`);
  if (Workstreams.isArchived(opened.task.state) && !Workstreams.isArchived(asked) && caller.who !== "YOU")
    throw new Refusal(
      `${opened.slug} is archived, which is ${SidecarConfig.user()}'s mark, so only they move it back`,
      2,
    );
  const landed = await Reviews.landing({
    file: { ...opened, task: { ...opened.task, ...tested } },
    state: reached({ was: opened.task.state, asked, caller }),
    caller,
  });
  const file = TaskFiles.open(given);
  const was = file.task.state;
  const now = landed.state;
  if (was === now && !reason && !tested.testing) return file;
  const task = {
    ...file.task,
    state: now,
    review: landed.review,
    ...tested,
    ...(now === "unassigned" ? { project: undefined } : {}),
  };
  const next = TaskFiles.restamp(file, task);
  record(next, {
    ...saidBy(caller),
    kind: "state",
    move: { was, now },
    ...filled({ reason, on }),
    ...tested,
  });
  return next;
};

// The stamp is an HTML comment read line by line, so a line break or a closing mark would cut it short.
const descriptionOf = (text: string): string => {
  const line = text.trim();
  const max = Workstreams.DESCRIPTION_MAX;
  if (line.includes("\n") || line.includes("-->"))
    throw new Refusal("a description is one line, and holds no -->, since the stamp is a comment", 2);
  if (line.length > max)
    throw new Refusal(`a description is at most ${max} characters, and this runs ${line.length}`, 2);
  return line;
};

const create = ({ title, description = "", kind, bug = false, parent, caller }: CreateInput): TaskFile => {
  const line = descriptionOf(description);
  const file = TaskFiles.create({ title, description: line, kind, bug, ...filled({ parent }) });
  if (line) record(file, { ...saidBy(caller), kind: "describe", now: line });
  if (Workstreams.isPermanent(file.task)) record(file, { ...saidBy(caller), kind: "kind", now: "permanent" });
  changed(file);
  return file;
};

const leadsOf = (sessions: LiveSession[], ticket: string | NamedWork): LiveSession[] =>
  sessions.filter(
    (one) =>
      (!one.archived || one.presence === "online") && one.seat?.role === "IC" && Seated.worksOn(one.seat, ticket),
  );

// An Individual Contributor goes the way a conversation's delete takes it, so its process ends while its transcript stays on disk.
const remove = async ({ given, caller }: { given: string; caller: Caller }): Promise<{ stopped: string[] }> => {
  const file = TaskFiles.open(given);
  if (!TaskTrash.holds(file)) throw new Refusal(`${file.slug} lives outside the artifacts, so it stays`, 2);
  const stopped: string[] = [];
  for (const lead of leadsOf(liveSessions(), file)) {
    const outcome = await removeSession(lead.key);
    const done = stopped.length ? `, after stopping ${stopped.join(", ")}` : "";
    if (outcome.refused)
      throw new Refusal(`${lead.name} did not stop: ${outcome.refused}${done}, so the task stays`, 2);
    stopped.push(lead.name ?? lead.key);
  }
  record(file, { ...saidBy(caller), kind: "remove", stopped });
  TaskTrash.trash(file);
  return { stopped };
};

const rename = ({ given, caller, title }: { given: string; caller: Caller; title: string }): TaskFile => {
  const file = TaskFiles.open(given);
  const isOwnLead = caller.who === "PL" && caller.seat?.project === file.task.project;
  if (caller.who !== "YOU" && !isOwnLead && Workstreams.isDomain(file.task))
    throw new Refusal(`a domain is ${SidecarConfig.user()}'s to rename, or its Project Lead's they ask`, 2);
  if (caller.who !== "YOU" && Workstreams.isTeam(file.task))
    throw new Refusal(
      `a team's name is raised to ${SidecarConfig.user()}: sidecar team rename ${file.slug} "<name>"`,
      2,
    );
  const now = title.trim();
  if (!now || now.includes("\n"))
    throw new Refusal('rename needs the new title in quotes, on one line: rename "<title>"', 2);
  if (now === file.title) return file;
  const next = TaskFiles.retitle(Renames.carry(file, now), now);
  record(next, { ...saidBy(caller), kind: "rename", was: file.title, now });
  return next;
};

const describe = ({ given, caller, description }: DescribeInput): TaskFile => {
  const file = TaskFiles.open(given);
  const now = descriptionOf(description);
  const was = file.description ?? "";
  if (now === was) return file;
  const next = TaskFiles.redescribe(file, now);
  record(next, { ...saidBy(caller), kind: "describe", ...filled({ was, now }) });
  return next;
};

// Only a temporary workstream closes, so what is permanent turns temporary on its way out.
const retired = (file: TaskFile, caller: Caller): Promise<TaskFile> => {
  record(TaskFiles.makeTemporary(file), { ...saidBy(caller), kind: "kind", now: "temporary" });
  return state({ given: file.slug, caller, state: "archived" });
};

const dismiss = async ({ given, caller }: DismissInput): Promise<TaskFile> => {
  const file = TaskFiles.open(given);
  return Workstreams.isPermanent(file.task)
    ? retired(file, caller)
    : state({ given: file.slug, caller, state: "archived" });
};

const dismissDomain = async ({ given, caller }: DismissInput): Promise<TaskFile> => {
  const file = Domains.bySlug(given);
  Domains.demandEmpty(file);
  return retired(file, caller);
};

export const TaskLane = {
  create,
  describe,
  descriptionOf,
  dismiss,
  dismissDomain,
  leadsOf,
  remove,
  rename,
  state,
};
