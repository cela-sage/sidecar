import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { AgentFace, LiveSession, SessionAgent } from "~~/shared/types/session";
import type { Project, Role, TaskState } from "~~/shared/types/task";
import type { TeamBoard } from "~~/shared/types/turn";
import type { Busy } from "../../../shared/utils/busy.ts";
import type { TaskMeta } from "../tasks.ts";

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
  work?: string;
}

export interface OrgTask {
  meta: TaskMeta;
  status: TaskState;
  mark: Mark;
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
  leads: OrgConversation[];
  alone?: OrgConversation;
  domains: OrgDomain[];
  tasks: OrgTask[];
  isLone: boolean;
  noDomain: OrgTask[];
  adrift: OrgConversation[];
  strays: OrgConversation[];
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
  catalogue: ArtifactMeta[];
  projects: Project[];
  asking?: string[];
  busy?: Record<string, Busy>;
  unseen?: string[];
  raised?: string[];
  order?: OrgOrder;
  boards?: Record<string, TeamBoard>;
}

export interface OrgPlace {
  row: OrgConversation;
  group?: OrgProject;
}
