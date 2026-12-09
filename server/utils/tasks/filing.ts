import type { LaneCreated } from "../../../lib/sidecar/lane.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { TaskFile, WorkstreamKind } from "../../../shared/types/task.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Tickets } from "../ticket/fields.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import type { Asked } from "./cli.ts";
import { Domains } from "./domains.ts";
import { TaskFiles } from "./file.ts";
import { TaskLane } from "./lane.ts";
import { Spinoff } from "./spinoff.ts";
import { Teams } from "./teams.ts";

export interface CreateAsked extends Asked {
  title: string;
  description?: string;
  kind: WorkstreamKind;
  bug?: boolean;
  parent?: string;
}

interface Filed {
  title: string;
  description?: string;
  caller: Caller;
}

interface BugAsked extends Filed {
  team?: TaskFile;
}

interface SubtaskAsked extends Filed {
  bug?: boolean;
  parent: string;
}

const intoBacklog = (slug: string, caller: Caller): LaneCreated => {
  const home = Domains.leadHomeOf(caller.seat);
  if (!home) return { slug };
  if (!home.domain) return { slug, assign: home.choices };
  TaskLane.assign({ given: slug, caller, project: home.domain });
  return { slug, backlog: home.domain };
};

// A bug filed from inside a team is a ticket of that team at once, where any other new one is still a spinoff.
const createBug = ({ title, description, caller, team }: BugAsked): LaneCreated => {
  const filed = TaskLane.create({
    title,
    kind: "temporary",
    bug: true,
    caller,
    ...(description ? { description } : {}),
  });
  if (!team?.task.project) return intoBacklog(filed.slug, caller);
  TaskLane.assign({ given: filed.slug, caller, project: team.task.project });
  return { slug: Tickets.set({ given: filed.slug, caller, set: { team: team.slug } }).slug };
};

// One level only, so a subtask that spans teams is split from its parent again rather than from itself.
const parentOf = (given: string): TaskFile => {
  const file = TaskFiles.open(given);
  if (!file.task.project || !Workstreams.isTicket(file.task))
    throw new Refusal(`${file.slug} is not a ticket on a project, so it takes no subtask`, 2);
  if (file.task.parent)
    throw new Refusal(`${file.slug} is a subtask of ${file.task.parent}, so split ${file.task.parent} instead`, 2);
  return file;
};

const createSubtask = ({ title, description, bug, caller, parent: given }: SubtaskAsked): LaneCreated => {
  const parent = parentOf(given);
  const project = parent.task.project ?? "";
  const home = parent.task.domain ? (Domains.named(project, parent.task.domain)?.slug ?? project) : project;
  const filed = TaskLane.create({
    title,
    kind: "temporary",
    parent: parent.slug,
    caller,
    ...(bug ? { bug } : {}),
    ...(description ? { description } : {}),
  });
  TaskLane.assign({ given: filed.slug, caller, project: home });
  return { slug: filed.slug, backlog: home };
};

const create = async ({ title, description, kind: asked, bug, parent, session }: CreateAsked): Promise<LaneCreated> => {
  const caller = TaskCaller.of(session);
  const more = description ? { description } : {};
  if (parent) {
    if (asked === "permanent") throw new Refusal("a subtask is a ticket, and a permanent workstream is none", 2);
    return createSubtask({ title, caller, parent, ...(bug ? { bug } : {}), ...more });
  }
  const team = asked === "temporary" ? Teams.inside(caller.seat) : undefined;
  if (bug && asked === "temporary") return createBug({ title, caller, ...more, ...(team ? { team } : {}) });
  if (team) {
    const line = TaskLane.descriptionOf(description ?? "");
    return Spinoff.open({
      title,
      team,
      author: TaskCaller.author(session),
      ...(line ? { description: line } : {}),
    });
  }
  const { slug } = TaskLane.create({ title, kind: asked, caller, ...more });
  return asked === "temporary" ? intoBacklog(slug, caller) : { slug };
};

export const TaskFiling = { create };
