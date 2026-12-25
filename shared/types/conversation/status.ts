import type { AgentLook } from "../look.ts";
import type { Role } from "../workstream/state.ts";

export const SessionAgentState = ["working", "idle", "offline"] as const;
export type SessionAgentState = (typeof SessionAgentState)[number];

export interface SessionAgentChange {
  id: string;
  state: SessionAgentState;
}

export interface SessionAgent extends SessionAgentChange {
  name: string;
  color: string;
  description?: string;
}

export interface AgentFace extends AgentLook {
  name: string;
  /** The name its face was drawn from, which stays its face once it is renamed. */
  born?: string;
}

/** What /status says of one conversation, where a sleeping one has no version. */
export interface ConversationFacts {
  folder?: string;
  session?: string;
  version?: string;
}

export type SessionStatus = "busy" | "idle" | "waiting";

export const Presence = ["online", "offline"] as const;
export type Presence = (typeof Presence)[number];
export type AgentPresence = Presence | "removed";

export const AgentAct = ["offline", "stop", "resume", "restart", "respawn", "tier"] as const;
export type AgentAct = (typeof AgentAct)[number];

export interface PresenceChange {
  key: string;
  presence: Presence;
  stopping?: boolean;
}

export interface StopAllReach {
  keys: string[];
}

export interface StoppedAll {
  stopped: string[];
  still: string[];
}

export interface Moved {
  from: string;
  to: string;
}

// no-live-session means no process ran under the key and none could be woken, and no-claude-code that nothing can wake it.
export type DeliveryRefusal =
  "no-live-session" | "no-claude-code" | "refused-by-inbox" | "dropped-as-repeat" | "mod-not-ready";

export type Delivery = { delivered: true; session: string } | { delivered: false; reason: DeliveryRefusal };

// What Sidecar shows of a conversation: the registry's status, or gone once no process holds it.
export type SessionState = SessionStatus | "gone";

export interface SessionLane {
  name: "review" | "blocked" | "working" | "done";
  // Set when `claude agents` could not be run and the lane came off the job file, which disagrees.
  derived?: boolean;
}

// A team seat keeps no domain, since its team names one and moves with it. No role means a conversation of yours.
export interface Seat {
  role?: Role;
  agent?: string;
  project?: string;
  domain?: string;
  team?: string;
  ticket?: string;
  // The folder of Sidecar's probe that started this conversation, which owns it wherever it sits.
  probe?: string;
}

export type Place = Pick<Seat, "project" | "domain" | "team" | "ticket">;

export const MemoryKind = ["fact", "lesson", "commitment"] as const;
export type MemoryKind = (typeof MemoryKind)[number];

export interface Memory {
  text: string;
  as: MemoryKind;
  source: string;
  at: string;
}

export interface Recalled {
  text: string;
  lines: number;
  size: number;
  cap: number;
}

export const CareerEvent = ["spawn", "move", "promotion", "respawn", "clear"] as const;
export type CareerEvent = (typeof CareerEvent)[number];

export interface CareerStep {
  event: CareerEvent;
  key: string;
  seat: Omit<Seat, "probe">;
  at: string;
}

export interface Person {
  id: string;
  key: string;
  at: number;
  memory: Memory[];
  career: CareerStep[];
  personality?: string;
  vibe?: string;
}

export interface LatestMessage {
  at: number;
  by: "agent" | "you";
  text: string;
}

export interface LiveSession {
  id: string;
  key: string;
  name?: string;
  cwd: string;
  // Its project's own folder where it runs in Sidecar's folder for the project, and its cwd anywhere else.
  folder: string;
  presence: Presence;
  color?: string;
  artifacts: string[];
  agents?: SessionAgent[];
  // Additive to the frozen contract: a narrower type on the client ignores these at runtime.
  status?: SessionStatus;
  waitingSince?: number;
  waitingFor?: string;
  needs?: string;
  gitBranch?: string;
  lastActive?: number;
  latest?: LatestMessage;
  lane?: SessionLane;
  detail?: string;
  // No background job owns this key: history Sidecar kept, not a conversation `claude agents` lists.
  archived?: boolean;
  startedAt?: number;
  // Set only when `claude agents` answered, so its absence means the agent view is unknown, not empty.
  inView?: boolean;
  agent?: AgentFace;
  restartsOn?: string;
  canRewind?: true;
  seat?: Seat;
}

export interface Renamed {
  key: string;
  agent: AgentFace;
}

export interface Retitled {
  key: string;
  title: string;
}
