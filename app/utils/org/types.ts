import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { ChannelSummary } from "~~/shared/types/events";
import type {
  AgentFace,
  LatestMessage,
  LiveSession,
  Presence,
  SessionAgent,
} from "~~/shared/types/conversation/status";
import type { Project, Role, TaskState } from "~~/shared/types/workstream/state";
import type { TeamBoard } from "~~/shared/types/board";
import type { Busy } from "../../../shared/utils/conversation/busy.ts";
import type { TaskMeta } from "../workstream/look.ts";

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
  latest?: LatestMessage;
  work?: string;
}

export interface OrgTask {
  meta: TaskMeta;
  status: TaskState;
  mark: Mark;
  own?: Mark;
  ownBy?: string;
  leads: OrgConversation[];
}

export interface OrgDomain {
  meta: TaskMeta;
  word: string;
  leads: OrgConversation[];
  teams: OrgTask[];
  mark?: Mark;
}

export interface OrgProject {
  project: Project;
  tint: string;
  mark?: Mark;
  domains: OrgDomain[];
  conversations: OrgConversation[];
}

export interface OrgTree {
  assistants: OrgConversation[];
  projects: OrgProject[];
}

/** What you can put in order by hand. */
export type OrgKept = "domains" | "seats" | "streams";

export interface OrgOrder {
  projects: string[];
  /** By the project they are in. */
  domains: Partial<Record<string, string[]>>;
  streams: Partial<Record<string, string[]>>;
  /** By the team they are in. */
  seats: Partial<Record<string, string[]>>;
}

export interface OrgInput {
  sessions: LiveSession[];
  catalogue: ArtifactMeta[];
  projects: Project[];
  asking?: string[];
  busy?: Record<string, Busy>;
  unseen?: string[];
  raised?: string[];
  channels?: Record<string, ChannelSummary>;
  seen?: Record<string, string>;
  failed?: string[];
  order?: OrgOrder;
  boards?: Record<string, TeamBoard>;
}

export interface OrgPlace {
  row: OrgConversation;
  group?: OrgProject;
}
