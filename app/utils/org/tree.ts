import type { LiveSession } from "~~/shared/types/session";
import type { Project, TaskState } from "~~/shared/types/task";
import type { TeamBoard } from "~~/shared/types/turn";
import { Seated } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Order } from "../order.ts";
import { Tasks, type TaskMeta } from "../tasks.ts";
import { Rows, type Heard, type Placed } from "./conversation.ts";
import type { Mark, OrgConversation, OrgDomain, OrgInput, OrgOrder, OrgProject, OrgTask, OrgTree } from "./types.ts";

// Every conversation is placed once, by its seat, the record the sidecar keeps when it starts one. A seat with a
// role sits in its team when that team is open in its project, or on its domain when it has no team. The tree is
// built from those seats, so a project can only show domains and teams. A seat with no role is one of yours, and it
// sits in your room with your assistants, as does a seat whose team or domain is gone. A conversation the sidecar
// did not start has no seat and is left out.

interface Sitting {
  placed: Placed;
  team?: string;
  domain?: string;
}

interface Building {
  project: Project;
  workstreams: TaskMeta[];
  sittings: Sitting[];
  heard: Heard;
  order: OrgOrder;
  boards: Record<string, TeamBoard>;
}

const TASK_MARK: Record<TaskState, Mark> = {
  unassigned: "queued",
  backlog: "queued",
  todo: "queued",
  running: "idle",
  blocked: "needs",
  waiting: "third",
  review: "needs",
  finished: "needs",
  archived: "archived",
};

const { byCrew, byLead, conversationOf, looseOf, onlineOf, placedOf, worst } = Rows;

const wordOf = ({ task }: TaskMeta): string => task.domain?.toLowerCase() ?? "";

const workOf = (row: OrgConversation, board?: TeamBoard): string => {
  if (!board?.tasks.length) return "";
  if (row.role === "AL") {
    const verified = board.tasks.filter(({ status }) => status === "completed").length;
    return verified === board.tasks.length ? "All verified" : `${verified} of ${board.tasks.length} verified`;
  }
  return board.tasks.find(({ owner, status }) => owner === row.key && status !== "completed")?.subject ?? "";
};

// A team's own state shows only while none of its seats is working, because the mark comes back when the turn ends.
const teamOf = (meta: TaskMeta, { sittings, heard, boards }: Building): OrgTask => {
  const slug = meta.slug.toLowerCase();
  const board = boards[meta.slug];
  const placing = { ...heard, slug: meta.slug, waiting: meta.task.state === "waiting" };
  const leads = sittings
    .filter((one) => one.team === slug)
    .map((one) => {
      const row = conversationOf(one.placed, placing);
      const work = workOf(row, board);
      return work ? { ...row, work } : row;
    })
    .sort(byCrew);
  const online = onlineOf(leads);
  const isRunning = online.some((one) => one.mark === "working" || one.mark === "thinking");
  const status = isRunning ? "running" : meta.task.state;
  const raised: Mark[] = heard.raised.has(meta.slug) ? ["raised"] : [];
  const own = isRunning ? [] : [TASK_MARK[status], ...raised];
  return { meta, status, mark: worst([...own, ...online.map((one) => one.mark)]) ?? "queued", leads };
};

export interface TreeDomainOptions {
  meta: TaskMeta;
  teams: OrgTask[];
  building: Building;
}

const domainOf = ({ meta, teams, building }: TreeDomainOptions): OrgDomain => {
  const word = wordOf(meta);
  const leads = building.sittings
    .filter((one) => one.domain === word && !one.team)
    .sort((a, b) => byLead(a.placed, b.placed))
    .map((one) => conversationOf(one.placed, building.heard));
  const mine = Order.arranged({
    items: teams.filter((one) => wordOf(one.meta) === word),
    saved: building.order.streams[meta.slug],
    idOf: (one) => one.meta.slug,
  });
  return { meta, word, leads, teams: mine, mark: worst([...leads, ...mine].map((one) => one.mark)) };
};

// A project that is one seat and nothing else opens that seat's conversation from its own row.
const aloneOf = (domains: OrgDomain[], unfiled: OrgTask[]): OrgConversation | undefined => {
  if (unfiled.length || domains.length > 1 || domains.some((one) => one.teams.length)) return undefined;
  const [only, ...more] = domains.flatMap((one) => one.leads);
  return only && !more.length ? only : undefined;
};

const projectOf = (building: Building, keys: string[]): OrgProject => {
  const { project, workstreams, order } = building;
  const theirs = workstreams.filter((one) => one.task.project === project.key);
  const records = theirs.filter((one) => Workstreams.isDomain(one.task));
  const words = new Set(records.map(wordOf));
  const teams = theirs.filter((one) => Workstreams.isPermanent(one.task)).map((one) => teamOf(one, building));
  const domains = records.map((meta) => domainOf({ meta, teams, building }));
  const unfiled = Order.arranged({
    items: teams.filter((one) => !words.has(wordOf(one.meta))),
    saved: order.streams[project.key],
    idOf: (one) => one.meta.slug,
  });
  const alone = aloneOf(domains, unfiled);
  return {
    project,
    tint: Tasks.tintOf(project.key, keys),
    mark: worst([...domains, ...unfiled].flatMap((one) => one.mark ?? [])),
    ...(alone ? { alone } : {}),
    domains,
    unfiled,
  };
};

// A project a workstream names but the projects list lacks still gets its place, named by its key.
const projectsOf = (workstreams: TaskMeta[], projects: Project[]): Project[] => {
  const known = new Set(projects.map((one) => one.key));
  const strays = new Set(workstreams.flatMap((one) => one.task.project ?? []).filter((key) => !known.has(key)));
  return [...projects, ...[...strays].map((key) => ({ key, name: key, token: key, folder: "", folders: [] }))];
};

// A workstream still open that is neither a domain nor a ticket: a team, or a backlog item before its project.
const isOpenRow = ({ task }: TaskMeta): boolean =>
  !Workstreams.isArchived(task.state) && !Workstreams.isDomain(task) && !Workstreams.isTicket(task);

// Where a seat sits in its project: its team while the team is one of the project's, else its domain while it has
// no team and the domain is one of the project's. A seat that names a team that is gone has no place.
const sittingOf = (placed: Placed, workstreams: TaskMeta[]): Sitting | undefined => {
  const { project, team, domain } = placed.seat;
  const theirs = workstreams.filter((one) => one.task.project === project);
  if (team) {
    const held = theirs.find((one) => Workstreams.isPermanent(one.task) && one.slug.toLowerCase() === team);
    return held ? { placed, team, ...(wordOf(held) ? { domain: wordOf(held) } : {}) } : undefined;
  }
  const isDomain = theirs.some((one) => Workstreams.isDomain(one.task) && wordOf(one) === domain);
  return domain && isDomain ? { placed, domain } : undefined;
};

// A seat whose team or domain is gone keeps its role on its row, and a seat with no role is a plain conversation.
const rowOf = (
  session: LiveSession,
  { seated, heard }: { seated: Map<string, Placed>; heard: Heard },
): OrgConversation => {
  const one = seated.get(session.key);
  return one ? conversationOf(one, heard) : looseOf({ session, heard });
};

const treeOf = ({
  sessions,
  catalogue,
  projects,
  asking = [],
  busy = {},
  unseen = [],
  raised = [],
  failed = [],
  order = { projects: [], streams: {} },
  boards = {},
}: OrgInput): OrgTree => {
  const heard: Heard = {
    asking: new Set(asking),
    busy,
    unseen: new Set(unseen),
    raised: new Set(raised),
    failed: new Set(failed),
  };
  const inView = sessions.some((session) => typeof session.inView === "boolean");
  const tracked = sessions.filter(
    (session) => !!session.seat && (inView ? session.inView : !session.archived || session.presence === "online"),
  );
  const workstreams = [...Tasks.withDomains(catalogue)].sort(Tasks.order);
  const all = projectsOf(workstreams, projects);
  const keys = all.map((one) => one.key);

  const placed = placedOf(tracked);
  const assistants = placed
    .filter((one) => one.seat.role === "EA")
    .sort((a, b) => Tasks.agentOrder(a.session, b.session))
    .map((one) => conversationOf(one, heard));
  const sittings = placed.flatMap((one) => (Seated.tagOf(one.seat) ? (sittingOf(one, workstreams) ?? []) : []));
  const groups = all.map((project) =>
    projectOf(
      {
        project,
        workstreams,
        sittings: sittings.filter((one) => one.placed.seat.project === project.key),
        heard,
        order,
        boards,
      },
      keys,
    ),
  );

  const taken = new Set([...assistants.map((row) => row.key), ...sittings.map((one) => one.placed.session.key)]);
  const seated = new Map(placed.map((one) => [one.session.key, one]));
  const homeless = tracked
    .filter((session) => !taken.has(session.key))
    .sort(Tasks.agentOrder)
    .map((session) => rowOf(session, { seated, heard }));
  return {
    assistants,
    homeless,
    inbox: workstreams.filter((one) => one.task.state === "unassigned"),
    projects: Order.arranged({ items: groups, saved: order.projects, idOf: (one) => one.project.key }),
    open: workstreams.filter(isOpenRow).length,
    conversations: tracked.length,
  };
};

export { treeOf };
