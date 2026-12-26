import type { VoicePick } from "../../utils/project/voice.ts";
import type { LeadColor } from "../look.ts";

export const TaskState = [
  "unassigned",
  "backlog",
  "todo",
  "running",
  "blocked",
  "waiting",
  "review",
  "finished",
  "archived",
] as const;
export type TaskState = (typeof TaskState)[number];

export const TicketLabel = ["draft", "refine", "refined"] as const;
export type TicketLabel = (typeof TicketLabel)[number];

export const Priority = ["urgent", "high", "normal", "low"] as const;
export type Priority = (typeof Priority)[number];

export const Tester = ["qa", "you", "pr"] as const;
export type Tester = (typeof Tester)[number];

export interface TicketFields {
  label?: TicketLabel;
  bug?: true;
  priority?: Priority;
  team?: string;
  testing?: Tester[];
  review?: Tester;
  parent?: string;
}

export const Role = ["EA", "PL", "OA", "DL", "AL", "IC"] as const;
export type Role = (typeof Role)[number];
// "YOU" is only a call with no session, and a live conversation with no role is "UNSEATED", which never acts as the user.
export const Who = [...Role, "YOU", "UNSEATED"] as const;
export type Who = (typeof Who)[number];
export type LeadRole = Extract<Role, "IC" | "AL">;

// Only a Project Lead settles a question as itself, since any other `--settle` closes it on the Domain Lead's word.
export type Settler = Extract<Role, "DL" | "PL">;

export const AskKind = ["escalation", "hire"] as const;
export type AskKind = (typeof AskKind)[number];

export interface AskVerdict {
  who?: Settler;
  from?: string;
  text: string;
  pick?: number;
  at: string;
}

export interface AskDecision {
  who: Who;
  from?: string;
  text: string;
  option?: number;
  at: string;
  recordedBy?: string;
}

export interface TaskAsk {
  kind: AskKind;
  from?: string;
  options: string[];
  verdict?: AskVerdict;
  decision?: AskDecision;
}

export type Thread = { [key: string]: unknown } & {
  id?: unknown;
  n?: unknown;
  at?: unknown;
  updated?: unknown;
  replies?: unknown;
};

export type AskThread = Thread & { ask: TaskAsk };

export const WorkstreamKind = ["permanent", "temporary"] as const;
export type WorkstreamKind = (typeof WorkstreamKind)[number];

export interface ArtifactTask extends TicketFields {
  project?: string;
  state: TaskState;
  lead?: string;
  /** `room` is a Project Lead's own or Chief of Staff's, where each thread is a job a little one does. */
  kind?: "permanent" | "domain" | "room";
  domain?: string;
  emoji?: string;
  icon?: string;
  id?: string;
  was?: string[];
}

export interface Renamed {
  from: string;
  to: string;
}

export interface TaskFile {
  path: string;
  slug: string;
  title: string;
  description?: string;
  task: ArtifactTask;
}

export interface ProjectLead {
  name: string;
  /** The main color of the project's logo, or one of Ink's where it has none. */
  color?: LeadColor;
  /** What the user picked over it, which stands until they ask for auto. */
  picked?: LeadColor;
  /** How the user wants it to text, over the personality drafted for it. */
  voice?: VoicePick;
}

export interface ProjectRow {
  key: string;
  name: string;
  token: string;
  folders: string[];
  icon?: string;
  image?: string;
  needsPr?: boolean;
  lead?: ProjectLead;
}

export interface Project extends ProjectRow {
  folder: string;
}
