import type { LiveSession, Presence, SessionAgent } from "~~/shared/types/session";
import type { Role } from "~~/shared/types/task";
import type { Busy } from "../../../shared/utils/busy.ts";
import { Titles, type RoleTitle } from "../../../shared/utils/titles.ts";
import { Tasks, type AgentState } from "../tasks.ts";
import type { Mark, OrgConversation, OrgProject, OrgTask } from "./types.ts";

export interface Placed {
  session: LiveSession;
  title: RoleTitle & { role: Role };
}

export interface Owned {
  session: LiveSession;
  title: RoleTitle;
}

export interface Heard {
  asking: Set<string>;
  busy: Record<string, Busy>;
  unseen: Set<string>;
  raised: Set<string>;
  failed: Set<string>;
}

export interface Placing extends Heard {
  slug?: string;
  waiting?: boolean;
}

const RANK: Record<Mark, number> = {
  raised: 10,
  needs: 9,
  waits: 8,
  failed: 7,
  working: 6,
  thinking: 5,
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

// Act now is what waits on you plus a lost connection: both raise their row, and neither ever hides.
const isActNow = (mark?: Mark): boolean => isForYou(mark) || mark === "failed";

const worst = (marks: Mark[]): Mark | undefined => {
  let was: Mark | undefined;
  for (const one of marks) if (!was || RANK[one] > RANK[was]) was = one;
  return was;
};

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

// A turn with a tool open is Working and one without is Thinking, while a running specialist is always work.
const liveOf = (session: LiveSession, { busy }: Heard): Mark =>
  busy[session.key]?.acting || session.agents?.some(isWorking) ? "working" : "thinking";

// One live mark stands for the row's own turn, its specialists or both, so the tip says which.
const doingOf = (session: LiveSession, heard: Heard): string | undefined => {
  const agents = session.agents ?? [];
  const working = agents.filter(isWorking).length;
  const parts = [
    ...(heard.busy[session.key]?.doing ? ["its own turn"] : []),
    ...(working ? [`${working} of ${agents.length} specialists`] : []),
  ];
  const word = liveOf(session, heard) === "working" ? "Working" : "Thinking";
  return agents.length && parts.length && session.presence === "online" ? `${word}: ${parts.join(" and ")}` : undefined;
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

// A process that is gone has no turn to be working, whatever the bus last heard, but it can still wait on you or
// have news you have not read. Presence is its own axis, so an asleep face can carry either.
const markOf = ({ session, heard, marks }: ConversationMarkOptions): Mark => {
  if (session.presence === "offline") {
    if (heard.asking.has(session.name ?? "")) return marks["needs input"];
    return heard.unseen.has(session.key) ? "unseen" : "offline";
  }
  const mark = marks[stateOf(session, heard)];
  return !isForYou(mark) && heard.failed.has(session.key) ? "failed" : mark;
};

export interface ConversationLooseOptions {
  session: LiveSession;
  heard: Heard;
  name?: string;
}

const looseOf = ({ session, heard, name }: ConversationLooseOptions): OrgConversation => {
  const title = session.name || session.cwd.split("/").filter(Boolean).at(-1) || session.key;
  const marks: Record<AgentState, Mark> = {
    working: liveOf(session, heard),
    "needs input": "waits",
    idle: finishedOf(session, heard),
  };
  const doing = doingOf(session, heard);
  return {
    key: session.key,
    title,
    name: name ?? title,
    mark: markOf({ session, heard, marks }),
    presence: session.presence,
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
    working: liveOf(session, heard),
    "needs input": isLead ? "needs" : "waits",
    idle: waiting && isLead ? "third" : finishedOf(session, heard),
  };
  const doing = doingOf(session, heard);
  return {
    key: session.key,
    title: session.name ?? "",
    name: nameOf(placed, slug),
    role: title.role,
    mark: markOf({ session, heard, marks }),
    presence: session.presence,
    ...(slug ? { slug } : {}),
    ...(session.agent ? { agent: session.agent } : {}),
    ...(isLead && session.agents?.length ? { agents: agentsOf(session) } : {}),
    ...(doing ? { doing } : {}),
  };
};

const byLead = (a: Placed, b: Placed): number =>
  LEAD_ORDER.indexOf(a.title.role) - LEAD_ORDER.indexOf(b.title.role) || Tasks.agentOrder(a.session, b.session);

const presenceOf = ({ mark, presence }: { mark: Mark; presence?: Presence }): Presence =>
  presence ?? (mark === "offline" ? "offline" : "online");

const isOffline = (row: OrgConversation): boolean => presenceOf(row) === "offline";

const onlineOf = (rows: OrgConversation[]): OrgConversation[] => rows.filter((row) => !isOffline(row));

const byName = (a: OrgConversation, b: OrgConversation): number =>
  Number(isOffline(a)) - Number(isOffline(b)) || (a.agent?.name ?? a.name).localeCompare(b.agent?.name ?? b.name);

const byCrew = (a: OrgConversation, b: OrgConversation): number =>
  Number(b.role === "AL") - Number(a.role === "AL") || byName(a, b);

const tasksOf = ({ domains, tasks, noDomain }: OrgProject): OrgTask[] => [
  ...domains.flatMap((one) => one.teams),
  ...tasks,
  ...noDomain,
];

const rowsOf = (group: OrgProject): OrgConversation[] => [
  ...group.leads,
  ...group.strays,
  ...tasksOf(group).flatMap((one) => one.leads),
  ...group.conversations,
];

export const Rows = {
  byCrew,
  byLead,
  byName,
  conversationOf,
  isActNow,
  isForYou,
  isTeamSeat,
  looseOf,
  onlineOf,
  ownedOf,
  placedOf,
  presenceOf,
  rowsOf,
  sameWord,
  tasksOf,
  worst,
};
