import { partition } from "es-toolkit";
import type { ChannelSummary } from "~~/shared/types/events";
import type { TaskState } from "~~/shared/types/workstream/state";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Order } from "../order.ts";
import { Tasks, type TaskMeta } from "../workstream/look.ts";
import { Rows, type Heard, type Placed } from "./conversation.ts";
import type { Mark, OrgDomain, OrgInput, OrgOrder, OrgProject, OrgTask, OrgTree } from "./types.ts";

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

const { aroundOf, byLead, byName, conversationOf, isTeamSeat, onlineOf, placedOf, worst } = Rows;

interface Seating {
  seats: Placed[];
  heard: Heard;
  order: OrgOrder;
  channels: Record<string, ChannelSummary>;
  seen: Record<string, string>;
}

const ownOf = (
  { slug, status }: { slug: string; status?: Mark },
  { heard, channels, seen }: Seating,
): Pick<OrgTask, "own" | "ownBy"> => {
  const { forUser, raiser } = channels[slug] ?? {};
  if (heard.raised.has(slug)) return { own: "raised", ...filled({ ownBy: raiser }) };
  if (status === "needs" || status === "third") return { own: status };
  const since = seen[slug];
  return forUser && since && forUser.at > since ? { own: "unseen", ownBy: forUser.by } : {};
};

// A running lead outranks its team's state and raise, because the exclamation comes back when the turn ends.
const teamOf = (meta: TaskMeta, seating: Seating): OrgTask => {
  const { seats, heard, order } = seating;
  const placing = { ...heard, slug: meta.slug, waiting: meta.task.state === "waiting" };
  const crew = seats
    .filter(({ seat }) => isTeamSeat(seat.role) && seat.team === meta.slug)
    .map((one) => conversationOf(one, placing))
    .sort(byName);
  const [first, others] = partition(crew, (row) => row.role === "AL");
  const placed = Order.arranged({ items: others, saved: order.seats[meta.slug], idOf: (row) => row.key });
  const leads = [...first, ...placed];
  const online = onlineOf(leads);
  const isRunning = online.some((one) => one.mark === "working" || one.mark === "thinking");
  const status = isRunning ? "running" : meta.task.state;
  const raised: Mark[] = heard.raised.has(meta.slug) ? ["raised"] : [];
  const own = isRunning ? [] : [TASK_MARK[status], ...raised];
  const mark = worst([...own, ...aroundOf(leads).map((one) => one.mark)]) ?? "queued";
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
    (session) => !session.seat.probe && (inView ? session.inView : !session.archived || session.presence === "online"),
  );
  const seated = placedOf(listed);
  const records = Tasks.withDomains(catalogue).sort(Tasks.order);

  const groups = projects.map((project): OrgProject => {
    const theirs = records.filter((one) => one.task.project === project.key);
    const seating = {
      seats: seated.filter(({ seat }) => seat.role !== "PL" && seat.project === project.key),
      heard,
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
    return { project, mark: worst(domains.flatMap((one) => one.mark ?? [])), domains };
  });

  const assistants = seated
    .filter(({ seat }) => seat.role === "PL")
    .sort((a, b) => Tasks.agentOrder(a.session, b.session))
    .map((one) => conversationOf(one, heard));
  return {
    assistants,
    projects: Order.arranged({ items: groups, saved: order.projects, idOf: (one) => one.project.key }),
  };
};

export { treeOf };
