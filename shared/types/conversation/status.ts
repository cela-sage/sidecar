import type { PersonalityOwn } from "../../utils/personality.ts";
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
  born?: string;
}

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
  napping?: true;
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

export type DeliveryRefusal =
  "no-live-session" | "no-claude-code" | "refused-by-inbox" | "dropped-as-repeat" | "mod-not-ready";

export type Delivery = { delivered: true; session: string } | { delivered: false; reason: DeliveryRefusal };

export type SessionState = SessionStatus | "gone";

export interface SessionLane {
  name: "review" | "blocked" | "working" | "done";
}

export interface Seat {
  role: Role;
  agent?: string;
  project?: string;
  domain?: string;
  team?: string;
  ticket?: string;
  probe?: string;
}

export type SeatPlace = Pick<Seat, "project" | "domain" | "team" | "ticket">;

export const MemoryKind = ["fact", "lesson", "commitment", "trust", "fix"] as const;
export type MemoryKind = (typeof MemoryKind)[number];

export interface Memory {
  id: string;
  text: string;
  as: MemoryKind;
  source: string;
  at: string;
  hand?: { at: string; was?: string };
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
  lines?: PersonalityOwn;
  was?: string;
}

export interface LatestMessage {
  at: number;
  by: "agent" | "you";
  text: string;
}

// `inView` is set only when `claude agents` answered, so its absence means unknown. `napping` is an offline one that fell asleep by itself.
export interface LiveSession {
  id: string;
  key: string;
  name?: string;
  cwd: string;
  folder: string;
  presence: Presence;
  napping?: true;
  color?: string;
  artifacts: string[];
  agents?: SessionAgent[];
  status?: SessionStatus;
  waitingSince?: number;
  waitingFor?: string;
  needs?: string;
  gitBranch?: string;
  lastActive?: number;
  latest?: LatestMessage;
  lane?: SessionLane;
  detail?: string;
  archived?: boolean;
  startedAt?: number;
  inView?: boolean;
  agent?: AgentFace;
  restartsOn?: string;
  canRewind?: true;
  seat: Seat;
}

export interface AgentRenamed {
  key: string;
  agent: AgentFace;
}

export interface Retitled {
  key: string;
  title: string;
}
