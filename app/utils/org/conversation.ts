import type { LiveSession, Presence, Seat, SessionAgent } from "~~/shared/types/session";
import type { Role } from "~~/shared/types/task";
import type { Busy } from "../../../shared/utils/busy.ts";
import { Tasks, type AgentState } from "../tasks.ts";
import type { Mark, OrgConversation, OrgProject, OrgTask } from "./types.ts";

export interface Placed {
  session: LiveSession;
  seat: Seat & { role: Role };
}

export interface Heard {
  asking: Set<string>;
  busy: Record<string, Busy>;
  unseen: Set<string>;
  raised: Set<string>;
}

export interface Placing extends Heard {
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
const LEAD_ORDER: Role[] = ["DL", "SL", "AL", "IC"];
const FOR_YOU: Mark[] = ["raised", "needs", "waits"];
const isTeamSeat = (role?: Role): boolean => role === "IC" || role === "AL";

const isForYou = (mark?: Mark): boolean => !!mark && FOR_YOU.includes(mark);

const worst = (marks: Mark[]): Mark | undefined => {
  let was: Mark | undefined;
  for (const one of marks) if (!was || RANK[one] > RANK[was]) was = one;
  return was;
};

const placedOf = (sessions: LiveSession[]): Placed[] =>
  sessions.flatMap((session) => {
    const { seat } = session;
    return seat?.role ? [{ session, seat: { ...seat, role: seat.role } }] : [];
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

const finishedOf = (session: LiveSession, { unseen }: Heard): Mark => (unseen.has(session.key) ? "unseen" : "idle");

export interface ConversationMarkOptions {
  session: LiveSession;
  heard: Heard;
  marks: Record<AgentState, Mark>;
}

// A process that is gone has no turn to be working or waiting, whatever the bus last heard.
const markOf = ({ session, heard, marks }: ConversationMarkOptions): Mark =>
  session.presence === "offline" ? "offline" : marks[stateOf(session, heard)];

const titleOf = ({ name, cwd, key }: LiveSession): string => name || cwd.split("/").filter(Boolean).at(-1) || key;

const looseOf = (session: LiveSession, heard: Heard): OrgConversation => {
  const title = titleOf(session);
  const marks: Record<AgentState, Mark> = {
    working: "working",
    "needs input": "waits",
    idle: finishedOf(session, heard),
  };
  const doing = doingOf(session, heard);
  return {
    key: session.key,
    title,
    name: title,
    mark: markOf({ session, heard, marks }),
    ...(session.agent ? { agent: session.agent } : {}),
    ...(doing ? { doing } : {}),
  };
};

// A Solution Lead seated on one ticket spawns into it, the way a team seat spawns into its team.
const conversationOf = ({ session, seat }: Placed, { slug, waiting = false, ...heard }: Placing): OrgConversation => {
  const isLead = isTeamSeat(seat.role);
  const home = slug ?? (seat.role === "SL" ? seat.ticket : undefined);
  const marks: Record<AgentState, Mark> = {
    working: "working",
    "needs input": isLead ? "needs" : "waits",
    idle: waiting && isLead ? "third" : finishedOf(session, heard),
  };
  const doing = doingOf(session, heard);
  return {
    key: session.key,
    title: titleOf(session),
    name: titleOf(session),
    role: seat.role,
    mark: markOf({ session, heard, marks }),
    ...(home ? { slug: home } : {}),
    ...(session.agent ? { agent: session.agent } : {}),
    ...(isLead && session.agents?.length ? { agents: agentsOf(session) } : {}),
    ...(doing ? { doing } : {}),
  };
};

const byLead = (a: Placed, b: Placed): number =>
  LEAD_ORDER.indexOf(a.seat.role) - LEAD_ORDER.indexOf(b.seat.role) || Tasks.agentOrder(a.session, b.session);

const presenceOf = (mark: Mark): Presence => (mark === "offline" ? "offline" : "online");

const isOffline = ({ mark }: OrgConversation): boolean => mark === "offline";

const onlineOf = (rows: OrgConversation[]): OrgConversation[] => rows.filter((row) => !isOffline(row));

const byName = (a: OrgConversation, b: OrgConversation): number =>
  Number(isOffline(a)) - Number(isOffline(b)) || (a.agent?.name ?? a.name).localeCompare(b.agent?.name ?? b.name);

const byCrew = (a: OrgConversation, b: OrgConversation): number =>
  Number(b.role === "AL") - Number(a.role === "AL") || byName(a, b);

const tasksOf = ({ domains }: OrgProject): OrgTask[] => domains.flatMap((one) => one.teams);

const rowsOf = (group: OrgProject): OrgConversation[] => [
  ...group.domains.flatMap((one) => one.leads),
  ...tasksOf(group).flatMap((one) => one.leads),
  ...group.conversations,
];

export const Rows = {
  byCrew,
  byLead,
  byName,
  conversationOf,
  isForYou,
  isTeamSeat,
  looseOf,
  onlineOf,
  placedOf,
  presenceOf,
  rowsOf,
  tasksOf,
  worst,
};
