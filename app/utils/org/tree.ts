import { partition } from "es-toolkit";
import type { ChannelSummary } from "~~/shared/types/events";
import type { LiveSession } from "~~/shared/types/conversation/status";
import type { Project, TaskState } from "~~/shared/types/workstream/state";
import type { TeamBoard } from "~~/shared/types/board";
import { ProjectFolders } from "../../../shared/utils/project/folders.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Boards } from "../board.ts";
import { Order } from "../order.ts";
import { Tasks, type TaskMeta } from "../workstream/look.ts";
import { Rows, type Heard, type Placed } from "./conversation.ts";
import type { Mark, OrgConversation, OrgDomain, OrgInput, OrgOrder, OrgProject, OrgTask, OrgTree } from "./types.ts";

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

const { byLead, byName, conversationOf, isTeamSeat, looseOf, onlineOf, placedOf, worst } = Rows;

const workOf = (row: OrgConversation, board?: TeamBoard): string => {
  if (!board?.tasks.length) return "";
  if (row.role === "AL") return Boards.doneOf(board.tasks);
  return board.tasks.find(({ owner, status }) => owner === row.key && status !== "completed")?.subject ?? "";
};

interface Seating {
  seats: Placed[];
  heard: Heard;
  boards: Record<string, TeamBoard>;
  order: OrgOrder;
  channels: Record<string, ChannelSummary>;
  seen: Record<string, string>;
}

// A channel row marks only what no row under it shows: a raise, its ticket's state where that waits on you or someone else, then posts past your line, and a channel you never opened has no line to be unread past.
const ownOf = (
  { slug, status }: { slug: string; status?: Mark },
  { heard, channels, seen }: Seating,
): Pick<OrgTask, "own" | "ownBy"> => {
  const { latest, raiser } = channels[slug] ?? {};
  if (heard.raised.has(slug)) return { own: "raised", ...(raiser ? { ownBy: raiser } : {}) };
  if (status === "needs" || status === "third") return { own: status };
  const since = seen[slug];
  return latest && since && latest.at > since ? { own: "unseen", ownBy: latest.by } : {};
};

// A running lead outranks its team's state and raise, because the exclamation comes back when the turn ends.
const teamOf = (meta: TaskMeta, seating: Seating): OrgTask => {
  const { seats, heard, boards, order } = seating;
  const placing = { ...heard, slug: meta.slug, waiting: meta.task.state === "waiting" };
  const crew = seats
    .filter(({ seat }) => isTeamSeat(seat.role) && seat.team === meta.slug)
    .map((one) => {
      const row = conversationOf(one, placing);
      const work = workOf(row, boards[meta.slug]);
      return work ? { ...row, work } : row;
    })
    .sort(byName);
  const [first, others] = partition(crew, (row) => row.role === "AL");
  const placed = Order.arranged({ items: others, saved: order.seats[meta.slug], idOf: (row) => row.key });
  const leads = [...first, ...placed];
  const online = onlineOf(leads);
  const isRunning = online.some((one) => one.mark === "working" || one.mark === "thinking");
  const status = isRunning ? "running" : meta.task.state;
  const raised: Mark[] = heard.raised.has(meta.slug) ? ["raised"] : [];
  const own = isRunning ? [] : [TASK_MARK[status], ...raised];
  const mark = worst([...own, ...online.map((one) => one.mark)]) ?? "queued";
  return {
    meta,
    status,
    mark,
    leads,
    ...ownOf({ slug: meta.slug, status: isRunning ? undefined : TASK_MARK[status] }, seating),
  };
};

const wordOf = ({ task }: TaskMeta): string => task.domain?.toLowerCase() ?? "";

interface DomainOptions {
  meta: TaskMeta;
  teams: TaskMeta[];
  seating: Seating;
}

const domainOf = ({ meta, teams, seating }: DomainOptions): OrgDomain => {
  const word = wordOf(meta);
  const arranged = Order.arranged({
    items: teams.filter((one) => wordOf(one) === word).map((one) => teamOf(one, seating)),
    saved: seating.order.streams[meta.slug],
    idOf: (one) => one.meta.slug,
  });
  const leads = seating.seats
    .filter(({ seat }) => !isTeamSeat(seat.role) && seat.domain?.toLowerCase() === word)
    .sort(byLead)
    .map((one) => conversationOf(one, seating.heard));
  return { meta, word, leads, teams: arranged, mark: worst([...leads, ...arranged].map((one) => one.mark)) };
};

// A conversation with no role is yours, so it sits under the project its seat names or its folder belongs to.
const projectOf = (session: LiveSession, projects: Project[]): string | undefined =>
  session.seat?.project ?? ProjectFolders.holding(projects, session.cwd)?.key;

// A probe owns what it started and its check removes it, so the tree draws nothing a probe owns.
const treeOf = ({
  sessions,
  catalogue,
  projects,
  asking = [],
  busy = {},
  unseen = [],
  raised = [],
  failed = [],
  order = { domains: {}, projects: [], seats: {}, streams: {} },
  boards = {},
  channels = {},
  seen = {},
}: OrgInput): OrgTree => {
  const heard: Heard = {
    asking: new Set(asking),
    busy,
    unseen: new Set(unseen),
    raised: new Set(raised),
    failed: new Set(failed),
  };
  const inView = sessions.some((session) => typeof session.inView === "boolean");
  const listed = sessions.filter(
    (session) => !session.seat?.probe && (inView ? session.inView : !session.archived || session.presence === "online"),
  );
  const seated = placedOf(listed);
  const yours = listed.filter((session) => !session.seat?.role);
  const records = Tasks.withDomains(catalogue).sort(Tasks.order);
  const keys = projects.map((one) => one.key);

  const groups = projects.map((project): OrgProject => {
    const theirs = records.filter((one) => one.task.project === project.key);
    const seating = {
      seats: seated.filter(({ seat }) => seat.role !== "EA" && seat.project === project.key),
      heard,
      boards,
      order,
      channels,
      seen,
    };
    const teams = theirs.filter((one) => Workstreams.isTeam(one.task));
    const domains = Order.arranged({
      items: theirs.filter((one) => Workstreams.isDomain(one.task)),
      saved: order.domains[project.key],
      idOf: (one) => one.slug,
    }).map((meta) => domainOf({ meta, teams, seating }));
    const conversations = yours
      .filter((session) => projectOf(session, projects) === project.key)
      .sort(Tasks.agentOrder)
      .map((session) => looseOf({ session, heard, project: project.key }));
    return {
      project,
      tint: Tasks.tintOf(project.key, keys),
      mark: worst([...domains.flatMap((one) => one.mark ?? []), ...conversations.map((one) => one.mark)]),
      domains,
      conversations,
    };
  });

  const assistants = seated
    .filter(({ seat }) => seat.role === "EA")
    .sort((a, b) => Tasks.agentOrder(a.session, b.session))
    .map((one) => conversationOf(one, heard));
  return {
    assistants,
    projects: Order.arranged({ items: groups, saved: order.projects, idOf: (one) => one.project.key }),
  };
};

export { treeOf };
