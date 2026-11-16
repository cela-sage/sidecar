import type { LaneCreated } from "../../../lib/sidecar/lane.ts";
import type { TaskFile, WorkstreamKind } from "../../../shared/types/task.ts";
import { Tickets } from "../ticket/fields.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import type { Asked } from "./cli.ts";
import { Domains } from "./domains.ts";
import { TaskLane } from "./lane.ts";
import { Spinoff } from "./spinoff.ts";
import { Teams } from "./teams.ts";

export interface CreateAsked extends Asked {
  title: string;
  description?: string;
  kind: WorkstreamKind;
  bug?: boolean;
}

interface Filed {
  title: string;
  description?: string;
  caller: Caller;
}

interface BugAsked extends Filed {
  team?: TaskFile;
}

const intoBacklog = (slug: string, caller: Caller): LaneCreated => {
  const home = Domains.leadHomeOf(caller.from);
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

const create = async ({ title, description, kind: asked, bug, session }: CreateAsked): Promise<LaneCreated> => {
  const caller = TaskCaller.of(session);
  const more = description ? { description } : {};
  const team = asked === "temporary" ? Teams.inside(caller.from) : undefined;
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
