import type { Role } from "./task.ts";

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

export interface AgentFace {
  name: string;
  icon: number;
}

export type SessionStatus = "busy" | "idle" | "waiting";

export const Presence = ["online", "offline"] as const;
export type Presence = (typeof Presence)[number];
export type AgentPresence = Presence | "removed";

export const AgentAct = ["offline", "stop", "resume", "restart", "respawn"] as const;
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

// no-live-session means no process ran under the key and none could be woken.
export type DeliveryRefusal = "no-live-session" | "refused-by-inbox" | "dropped-as-repeat" | "mod-not-ready";

export type Delivery = { delivered: true; session: string } | { delivered: false; reason: DeliveryRefusal };

// What the sidecar shows of a conversation: the registry's status, or gone once no process holds it.
export type SessionState = SessionStatus | "gone";

export interface SessionLane {
  name: "review" | "blocked" | "working" | "done";
  // Set when `claude agents` could not be run and the lane came off the job file, which disagrees.
  derived?: boolean;
}

// Where the sidecar seated a conversation it started: the role it holds and the project, domain and team it works in.
// The title is the agent's own and says none of this, so a conversation the sidecar did not start has no seat.
// A seat with no role is one of yours, such as a plain /spawn, and acts as you.
export interface Seat {
  role?: Role;
  project?: string;
  domain?: string;
  team?: string;
  ticket?: string;
  agent?: string;
  by: string;
}

// Where a new conversation works, and the role it holds there when its agent does not already say.
export type Place = Pick<Seat, "role" | "project" | "domain" | "team" | "ticket">;

export interface LiveSession {
  id: string;
  key: string;
  name?: string;
  cwd: string;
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
  lane?: SessionLane;
  detail?: string;
  // No background job owns this key: history the sidecar kept, not a conversation `claude agents` lists.
  archived?: boolean;
  startedAt?: number;
  // Set only when `claude agents` answered, so its absence means the agent view is unknown, not empty.
  inView?: boolean;
  agent?: AgentFace;
  restartsOn?: string;
  canRewind?: true;
  seat?: Seat;
}

export interface Retitled {
  key: string;
  title: string;
}
