import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { AgentFace, LiveSession, Presence, SessionAgent } from "~~/shared/types/session";
import type { Project, Role, TaskState } from "~~/shared/types/task";
import type { TeamBoard } from "~~/shared/types/turn";
import type { Busy } from "../../../shared/utils/busy.ts";
import type { TaskMeta } from "../tasks.ts";

// Colour means alive: a mark is black and white at rest, takes the agent's colour while it works, thinks or has news,
// and turns red only for a lost connection.
export type Mark =
  | "raised"
  | "working"
  | "thinking"
  | "needs"
  | "waits"
  | "failed"
  | "third"
  | "queued"
  | "unseen"
  | "idle"
  | "offline"
  | "archived";

export interface OrgConversation {
  key: string;
  title: string;
  name: string;
  role?: Role;
  project?: string;
  mark: Mark;
  presence: Presence;
  slug?: string;
  agent?: AgentFace;
  agents?: SessionAgent[];
  doing?: string;
  work?: string;
}

// A team: its channel and the seats in it, its Accountable Lead first.
export interface OrgTask {
  meta: TaskMeta;
  status: TaskState;
  mark: Mark;
  leads: OrgConversation[];
}

// A domain: the seats on the domain itself, its leads and anyone whose ticket waits for a team, then its teams.
export interface OrgDomain {
  meta: TaskMeta;
  word: string;
  leads: OrgConversation[];
  teams: OrgTask[];
  mark?: Mark;
}

// A project holds domains and nothing else. A team that names no domain of the project waits in unfiled, a channel
// and never a seat, because every seat sits on a domain or in a team, or leaves the project for your room.
export interface OrgProject {
  project: Project;
  tint: string;
  mark?: Mark;
  alone?: OrgConversation;
  domains: OrgDomain[];
  unfiled: OrgTask[];
}

// Your room holds your assistants, then every conversation the sidecar started that has no domain or team to sit in.
// A conversation the sidecar did not start has no seat and is not in the tree.
export interface OrgTree {
  assistants: OrgConversation[];
  homeless: OrgConversation[];
  inbox: TaskMeta[];
  projects: OrgProject[];
  open: number;
  conversations: number;
}

export interface OrgOrder {
  projects: string[];
  streams: Partial<Record<string, string[]>>;
}

export interface OrgInput {
  sessions: LiveSession[];
  catalogue: ArtifactMeta[];
  projects: Project[];
  asking?: string[];
  busy?: Record<string, Busy>;
  unseen?: string[];
  raised?: string[];
  failed?: string[];
  order?: OrgOrder;
  boards?: Record<string, TeamBoard>;
}

export interface OrgPlace {
  row: OrgConversation;
  group?: OrgProject;
}
