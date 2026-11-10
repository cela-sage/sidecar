import type { AgentFace, LiveSession, Presence, SessionAgent } from "~~/shared/types/session";
import type { Project, Role, TaskState } from "~~/shared/types/task";
import type { Busy } from "../../shared/utils/busy.ts";
import { Titles, type RoleTitle } from "../../shared/utils/titles.ts";
import { Workstreams } from "../../shared/utils/workstream.ts";
import { Order } from "./order.ts";
import { Tasks, type AgentState, type TaskMeta } from "./tasks.ts";

// Amber is a conversation outside a task waiting on you, red a task or its Individual Contributor waiting on you.
export type Mark =
  "raised" | "working" | "needs" | "waits" | "third" | "queued" | "unseen" | "idle" | "offline" | "archived";

export interface OrgConversation {
  key: string;
  title: string;
  name: string;
  role?: Role;
  mark: Mark;
  slug?: string;
  agent?: AgentFace;
  agents?: SessionAgent[];
  doing?: string;
}

export interface OrgTask {
  meta: TaskMeta;
  status: TaskState;
  mark: Mark;
  leads: OrgConversation[];
}

export interface OrgProject {
  project: Project;
  tint: string;
  mark?: Mark;
  leads: OrgConversation[];
  tasks: OrgTask[];
  archived: OrgTask[];
  conversations: OrgConversation[];
}

export interface OrgTree {
  assistants: OrgConversation[];
  inbox: TaskMeta[];
  projects: OrgProject[];
  unplaced: OrgConversation[];
  open: number;
  conversations: number;
}

export interface OrgOrder {
  projects: string[];
  streams: Partial<Record<string, string[]>>;
}

export interface OrgInput {
  sessions: LiveSession[];
  tasks: TaskMeta[];
  projects: Project[];
  asking?: string[];
  busy?: Record<string, Busy>;
  unseen?: string[];
  raised?: string[];
  order?: OrgOrder;
}

interface Placed {
  session: LiveSession;
  title: RoleTitle & { role: Role };
}

interface Owned {
  session: LiveSession;
  title: RoleTitle;
}

interface Heard {
  asking: Set<string>;
  busy: Record<string, Busy>;
  unseen: Set<string>;
  raised: Set<string>;
}

interface Placing extends Heard {
  slug?: string;
  waiting?: boolean;
}

const RANK: Record<Mark, number> = {
  raised: 8,
  needs: 7,
  waits: 6,
  working: 5,
  unseen: 4,
  third: 3,
  queued: 2,
  idle: 1,
  offline: 0,
  archived: 0,
};
const TASK_MARK: Record<TaskState, Mark> = {
  unassigned: "queued",
  assigned: "queued",
  assessed: "queued",
  running: "idle",
  blocked: "needs",
  waiting: "third",
  finished: "needs",
  archived: "archived",
};
const LEAD_ORDER: Role[] = ["DL", "SL", "AL", "IC"];
const isTeamSeat = (role?: Role): boolean => role === "IC" || role === "AL";

const worst = (marks: Mark[]): Mark | undefined =>
  marks.reduce<Mark | undefined>((was, one) => (!was || RANK[one] > RANK[was] ? one : was), undefined);

const sameWord = (a = "", b = ""): boolean => a.toLowerCase() === b.toLowerCase();

const placedOf = (sessions: LiveSession[]): Placed[] =>
  sessions.flatMap((session) => {
    const title = session.name ? Titles.parse(session.name) : undefined;
    return title?.role ? [{ session, title: { ...title, role: title.role } }] : [];
  });

const ownedOf = (sessions: LiveSession[]): Owned[] =>
  sessions.flatMap((session) => {
    const title = session.name ? Titles.parse(session.name) : undefined;
    return title && !title.role ? [{ session, title }] : [];
  });

const isWorking = ({ state }: SessionAgent): boolean => state === "working";

// Only the turn bus knows a turn is open, and a permission prompt never reaches the bus, so the registry's waiting does.
const stateOf = (session: LiveSession, { asking, busy }: Heard): AgentState => {
  const bus = busy[session.key];
  if (bus?.asking || session.status === "waiting") return "needs input";
  if (bus?.doing) return "working";
  if (asking.has(session.name ?? "") || Tasks.agentStateOf(session) === "needs input") return "needs input";
  return session.agents?.some(isWorking) ? "working" : "idle";
};

// One working mark stands for the row's own turn, its specialists or both, so the tip says which.
const doingOf = (session: LiveSession, { busy }: Heard): string | undefined => {
  const agents = session.agents ?? [];
  const working = agents.filter(isWorking).length;
  const parts = [
    ...(busy[session.key]?.doing ? ["its own turn"] : []),
    ...(working ? [`${working} of ${agents.length} specialists`] : []),
  ];
  return agents.length && parts.length && session.presence === "online" ? `Working: ${parts.join(" and ")}` : undefined;
};

// A specialist runs inside its lead's process, so a lead that is gone took every one of them with it.
const agentsOf = ({ agents = [], presence }: LiveSession): SessionAgent[] =>
  presence === "offline" ? agents.map((one) => ({ ...one, state: "offline" })) : agents;

const finishedOf = (session: LiveSession, { unseen }: Heard): Mark =>
  unseen.has(session.key) ? "unseen" : "idle";

// A process that is gone has no turn to be working or waiting, whatever the bus last heard.
const markOf = (session: LiveSession, heard: Heard, marks: Record<AgentState, Mark>): Mark =>
  session.presence === "offline" ? "offline" : marks[stateOf(session, heard)];

const looseOf = (session: LiveSession, heard: Heard, name?: string): OrgConversation => {
  const title = session.name || session.cwd.split("/").filter(Boolean).at(-1) || session.key;
  const marks: Record<AgentState, Mark> = {
    working: "working",
    "needs input": "waits",
    idle: finishedOf(session, heard),
  };
  const doing = doingOf(session, heard);
  return {
    key: session.key,
    title,
    name: name ?? title,
    mark: markOf(session, heard, marks),
    ...(session.agent ? { agent: session.agent } : {}),
    ...(doing ? { doing } : {}),
  };
};

const nameOf = ({ title }: Placed, slug?: string): string => {
  const after = title.words.slice(title.words.indexOf(title.role) + 1);
  const words = slug && sameWord(after[0], slug) ? after.slice(1) : after;
  return words.join(" ") || title.rest;
};

const conversationOf = (placed: Placed, { slug, waiting = false, ...heard }: Placing): OrgConversation => {
  const { session, title } = placed;
  const isLead = isTeamSeat(title.role);
  const marks: Record<AgentState, Mark> = {
    working: "working",
    "needs input": isLead ? "needs" : "waits",
    idle: waiting && isLead ? "third" : finishedOf(session, heard),
  };
  const doing = doingOf(session, heard);
  return {
    key: session.key,
    title: session.name ?? "",
    name: nameOf(placed, slug),
    role: title.role,
    mark: markOf(session, heard, marks),
    ...(slug ? { slug } : {}),
    ...(session.agent ? { agent: session.agent } : {}),
    ...(isLead && session.agents?.length ? { agents: agentsOf(session) } : {}),
    ...(doing ? { doing } : {}),
  };
};

const byLead = (a: Placed, b: Placed): number =>
  LEAD_ORDER.indexOf(a.title.role) - LEAD_ORDER.indexOf(b.title.role) || Tasks.agentOrder(a.session, b.session);

const presenceOf = (mark: Mark): Presence => (mark === "offline" ? "offline" : "online");

const isOffline = ({ mark }: OrgConversation): boolean => mark === "offline";

const onlineOf = (rows: OrgConversation[]): OrgConversation[] => rows.filter((row) => !isOffline(row));

const byName = (a: OrgConversation, b: OrgConversation): number =>
  Number(isOffline(a)) - Number(isOffline(b)) || (a.agent?.name ?? a.name).localeCompare(b.agent?.name ?? b.name);

// A running lead outranks its workstream's state and raise, because the exclamation comes back when the turn ends.
const taskOf = (meta: TaskMeta, placed: Placed[], heard: Heard): OrgTask => {
  const placing = { ...heard, slug: meta.slug, waiting: meta.task.state === "waiting" };
  const leads = placed
    .filter((one) => isTeamSeat(one.title.role) && Titles.belongsTo(one.title, meta.slug))
    .map((one) => conversationOf(one, placing))
    .sort(byName);
  const online = onlineOf(leads);
  const isRunning = online.some((one) => one.mark === "working");
  const status = isRunning ? "running" : meta.task.state;
  const raised: Mark[] = heard.raised.has(meta.slug) ? ["raised"] : [];
  const own = isRunning ? [] : [TASK_MARK[status], ...raised];
  const mark = worst([...own, ...online.map((one) => one.mark)]) ?? "queued";
  return { meta, status, mark, leads };
};

const projectsOf = (tasks: TaskMeta[], projects: Project[]): Project[] => {
  const known = new Set(projects.map((one) => one.key));
  const strays = new Set(tasks.flatMap((one) => one.task.project ?? []).filter((key) => !known.has(key)));
  return [...projects, ...[...strays].map((key) => ({ key, name: key, token: key, folder: "" }))];
};

const treeOf = ({
  sessions,
  tasks,
  projects,
  asking = [],
  busy = {},
  unseen = [],
  raised = [],
  order = { projects: [], streams: {} },
}: OrgInput): OrgTree => {
  const heard: Heard = { asking: new Set(asking), busy, unseen: new Set(unseen), raised: new Set(raised) };
  const inView = sessions.some((session) => typeof session.inView === "boolean");
  const listed = sessions.filter((session) =>
    inView ? session.inView : !session.archived || session.presence === "online",
  );
  const placed = placedOf(listed);
  const owned = ownedOf(listed);
  const ordered = [...tasks].sort(Tasks.order);
  const all = projectsOf(ordered, projects);
  const keys = all.map((one) => one.key);

  const groups = all.map((project): OrgProject => {
    const theirs = placed.filter((one) => one.title.role !== "EA" && sameWord(one.title.token, project.token));
    const built = ordered.filter((one) => one.task.project === project.key).map((one) => taskOf(one, theirs, heard));
    const claimed = new Set(built.flatMap((one) => one.leads.map((row) => row.key)));
    const leads = theirs
      .filter((one) => !isTeamSeat(one.title.role) || !claimed.has(one.session.key))
      .sort(byLead)
      .map((one) => conversationOf(one, heard));
    const open = built.filter((one) => !Workstreams.isArchived(one.status));
    const conversations = owned
      .filter((one) => sameWord(one.title.token, project.token))
      .sort((a, b) => Tasks.agentOrder(a.session, b.session))
      .map((one) => looseOf(one.session, heard, one.title.rest));
    return {
      project,
      tint: Tasks.tintOf(project.key, keys),
      mark: worst([...leads, ...open, ...conversations].map((one) => one.mark)),
      leads,
      tasks: Order.arranged({ items: open, saved: order.streams[project.key], idOf: (one) => one.meta.slug }),
      archived: built.filter((one) => Workstreams.isArchived(one.status)),
      conversations,
    };
  });

  const assistants = placed
    .filter((one) => one.title.role === "EA")
    .sort((a, b) => Tasks.agentOrder(a.session, b.session))
    .map((one) => conversationOf(one, heard));
  const placedRows = groups.flatMap((group) => [
    ...group.leads,
    ...[...group.tasks, ...group.archived].flatMap((one) => one.leads),
    ...group.conversations,
  ]);
  const seen = new Set([...assistants, ...placedRows].map((row) => row.key));
  const unplaced = listed
    .filter((session) => !seen.has(session.key))
    .sort(Tasks.agentOrder)
    .map((session) => {
      const role = placed.find((one) => one.session.key === session.key);
      return role ? conversationOf(role, heard) : looseOf(session, heard);
    });
  return {
    assistants,
    inbox: ordered.filter((one) => one.task.state === "unassigned"),
    projects: Order.arranged({ items: groups, saved: order.projects, idOf: (one) => one.project.key }),
    unplaced,
    open: tasks.filter((one) => !Workstreams.isArchived(one.task.state)).length,
    conversations: seen.size + unplaced.length,
  };
};

export interface OrgPlace {
  row: OrgConversation;
  group?: OrgProject;
}

const placeOf = (tree: OrgTree, key: string): OrgPlace | undefined => {
  const is = (row: OrgConversation): boolean => row.key === key;
  for (const group of tree.projects) {
    const rows = [
      ...group.leads,
      ...[...group.tasks, ...group.archived].flatMap((one) => one.leads),
      ...group.conversations,
    ];
    const row = rows.find(is);
    if (row) return { row, group };
  }
  const row = [...tree.assistants, ...tree.unplaced].find(is);
  return row ? { row } : undefined;
};

const everyone = (tree: OrgTree): OrgConversation[] => [
  ...tree.assistants,
  ...tree.projects.flatMap((group) => [...group.leads, ...group.tasks.flatMap((one) => onlineOf(one.leads))]),
  ...tree.unplaced,
];

const mentionable = (tree: OrgTree, key: string): OrgConversation[] => {
  const group = placeOf(tree, key)?.group;
  const rows = group
    ? [...group.leads, ...group.tasks.flatMap((one) => onlineOf(one.leads)), ...group.conversations]
    : everyone(tree);
  return rows.filter((row) => row.key !== key);
};

const taskIn = (tree: OrgTree, slug: string): OrgTask | undefined =>
  tree.projects.flatMap((group) => [...group.tasks, ...group.archived]).find((one) => one.meta.slug === slug);

const statusOf = (tree: OrgTree, slug: string): TaskState | undefined => taskIn(tree, slug)?.status;

const conversationsOf = (tree: OrgTree): OrgConversation[] => [
  ...tree.assistants,
  ...tree.unplaced,
  ...tree.projects.flatMap((group) => [
    ...group.leads,
    ...[...group.tasks, ...group.archived].flatMap((one) => one.leads),
    ...group.conversations,
  ]),
];

const titles = (tree: OrgTree): Map<string, string> => {
  const keys = new Map<string, string | undefined>();
  for (const { key, title } of conversationsOf(tree)) {
    if (!keys.has(title)) keys.set(title, key);
    else if (keys.get(title) !== key) keys.set(title, undefined);
  }
  return new Map([...keys].flatMap(([title, key]) => (title && key ? [[title, key] as const] : [])));
};

export const Org = { everyone, mentionable, onlineOf, placeOf, presenceOf, statusOf, taskIn, titles, treeOf };
