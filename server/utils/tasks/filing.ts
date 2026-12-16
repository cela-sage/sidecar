import type { LaneCreated } from "../../../shared/types/workstream/lane.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { TaskFile, WorkstreamKind } from "../../../shared/types/workstream/state.ts";
import { errorText } from "../../../lib/text.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { DeskRoutes } from "../desk/routes.ts";
import { Tickets } from "../ticket/fields.ts";
import { TaskCaller, type Caller } from "../workstream/caller.ts";
import type { Asked } from "../workstream/cli.ts";
import { Domains } from "../project/domain.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskLane } from "../workstream/lane.ts";
import { Spinoff } from "../workstream/spinoff.ts";
import { Teams } from "./teams.ts";

export interface CreateAsked extends Asked {
  title: string;
  description?: string;
  kind: WorkstreamKind;
  bug?: boolean;
  parent?: string;
  domain?: string;
  cwd?: string;
}

interface Filed {
  title: string;
  description?: string;
  caller: Caller;
}

interface BugAsked extends Filed {
  team?: TaskFile;
  cwd?: string;
}

interface SubtaskAsked extends Filed {
  bug?: boolean;
  parent: string;
}

interface Landing {
  slug: string;
  caller: Caller;
  domain?: string;
  cwd?: string;
}

const landed = ({ slug, caller, domain }: Required<Omit<Landing, "cwd">>): LaneCreated => {
  TaskLane.assign({ given: slug, caller, project: domain });
  return { slug, backlog: domain };
};

// The router places a ticket that names no domain, so a new one waits in the inbox only when it cannot tell.
const intoBacklog = async ({ slug, caller, domain, cwd }: Landing): Promise<LaneCreated> => {
  if (domain) return landed({ slug, caller, domain: Domains.bySlug(domain).slug });
  const home = Domains.leadHomeOf(caller.seat);
  if (home?.domain) return landed({ slug, caller, domain: home.domain });
  const routed = await DeskRoutes.domainOf({ file: TaskFiles.open(slug), ...(cwd ? { cwd } : {}) }).catch(
    (error: unknown) => {
      console.error(`[filing] ${slug} was not routed: ${errorText(error)}`);
      return undefined;
    },
  );
  if (routed) return { ...landed({ slug, caller, domain: routed }), routed: true };
  return home ? { slug, assign: home.choices } : { slug };
};

// A bug filed from inside a team is a ticket of that team at once, where any other new one is still a spinoff.
const createBug = async ({ title, description, caller, team, cwd }: BugAsked): Promise<LaneCreated> => {
  const filed = TaskLane.create({
    title,
    kind: "temporary",
    bug: true,
    caller,
    ...(description ? { description } : {}),
  });
  if (!team?.task.project) return await intoBacklog({ slug: filed.slug, caller, ...(cwd ? { cwd } : {}) });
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

const create = async ({
  title,
  description,
  kind: asked,
  bug,
  parent,
  domain,
  session,
  cwd,
}: CreateAsked): Promise<LaneCreated> => {
  const caller = TaskCaller.of(session);
  const where = cwd ? { cwd } : {};
  const more = description ? { description } : {};
  if (domain && (parent || asked === "permanent"))
    throw new Refusal("--domain files a ticket into that domain's backlog, so it takes no --parent or --permanent", 2);
  if (domain) {
    const { slug } = TaskLane.create({ title, kind: asked, caller, ...(bug ? { bug } : {}), ...more });
    return await intoBacklog({ slug, caller, domain });
  }
  if (parent) {
    if (asked === "permanent") throw new Refusal("a subtask is a ticket, and a permanent workstream is none", 2);
    return createSubtask({ title, caller, parent, ...(bug ? { bug } : {}), ...more });
  }
  const team = asked === "temporary" ? Teams.inside(caller.seat) : undefined;
  if (bug && asked === "temporary")
    return await createBug({ title, caller, ...more, ...where, ...(team ? { team } : {}) });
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
  return asked === "temporary" ? await intoBacklog({ slug, caller, ...where }) : { slug };
};

export const TaskFiling = { create };
