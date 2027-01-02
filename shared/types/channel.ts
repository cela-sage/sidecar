import type { AgentAct, AgentFace, Presence, SessionStatus } from "./conversation/status.ts";
import type { MessageAttachment } from "./conversation/turn/message.ts";
import type { Answer } from "./question.ts";
import type { Role } from "./workstream/state.ts";

export interface ChannelMember {
  key: string;
  role: Role;
  title: string;
  presence: Presence;
  status?: SessionStatus;
  agent?: AgentFace;
  joined: string;
  guest?: true;
}

export type RemovedMember = Pick<ChannelMember, "key" | "title" | "agent"> & Partial<Pick<ChannelMember, "role">>;

export interface OutsideRead {
  key: string;
  read?: string;
}

export interface PostReach {
  all?: true;
  user?: true;
  notified: string[];
  missed: string[];
  repeated: string[];
  asleep: string[];
  outside: OutsideRead[];
}

export interface ChannelReaction {
  emoji: string;
  code?: string;
  by: string[];
}

export interface ReactionNote {
  post: string;
  emoji: string;
  code?: string;
  text: string;
}

export interface ChannelPost {
  kind: "post";
  id: string;
  at: string;
  by: string;
  text: string;
  thread?: string;
  attached?: MessageAttachment[];
  broadcast?: true;
  finished?: true;
  options?: Answer[];
  reach: PostReach;
  answered?: string;
  withdrawn?: string;
  reactions?: ChannelReaction[];
}

interface Said {
  id: string;
  at: string;
  by?: string;
}

export type SystemLine =
  | (Said & { kind: "join"; key: string; note?: string })
  | (Said & { kind: "invite"; key: string })
  | (Said & { kind: "uninvite"; key: string })
  | (Said & { kind: "offline"; keys: string[]; confirmed?: true })
  | (Said & { kind: "online"; keys: string[] })
  | (Said & { kind: "control"; key: string; act: AgentAct; by: string })
  | (Said & { kind: "removed"; keys: string[] })
  | (Said & { kind: "leave"; keys: string[] })
  | (Said & { kind: "clear"; key: string })
  | (Said & { kind: "respawn"; key: string })
  | (Said & { kind: "assign"; key: string })
  | (Said & { kind: "branch"; key: string })
  | (Said & { kind: "move"; key: string })
  | (Said & { kind: "archive" })
  | (Said & { kind: "restore" });

export type ChannelLine = ChannelPost | SystemLine;

export interface DirectMessage {
  at: string;
  from: string;
  to: string;
  text: string;
}

export interface ChannelDm {
  pair: [string, string];
  messages: DirectMessage[];
}

export interface Channel {
  slug: string;
  title: string;
  archived: boolean;
  raised: string[];
  members: ChannelMember[];
  removed: RemovedMember[];
  lines: ChannelLine[];
  threads: Record<string, ChannelPost[]>;
  dms: ChannelDm[];
}

export interface Refused {
  key: string;
  reason: string;
}

export interface Killed {
  killed: string[];
  asleep: string[];
  stopping: string[];
  refused: Refused[];
}

export interface Resumed {
  resumed: string[];
  refused: Refused[];
}

export interface Guested {
  key: string;
  name: string;
}

export interface OpenWork {
  what: string;
  opens: "chat" | "tasks" | "workflows" | "card" | "post" | "escalation";
  ref?: string;
}

export interface OfflineStates {
  going: string[];
  held: string[];
  kept: Record<string, string>;
  refused: Record<string, OpenWork[]>;
}

export type Confirmed =
  | { state: "going"; key: string; name: string }
  | { state: "held"; key: string; name: string }
  | { state: "asleep"; key: string; name: string }
  | { state: "kept"; key: string; name: string; because: string }
  | { state: "refused"; key: string; name: string; open: OpenWork[] };

export interface Taken {
  slug: string;
  title: string;
  archived: boolean;
  members: ChannelMember[];
  removed: RemovedMember[];
  lines: ChannelLine[];
  reactions: ReactionNote[];
}

export interface CliTold {
  text: string;
}

export interface CliGuested extends Guested {
  slug: string;
}

export interface CliConfirmed {
  slug: string;
  confirmed: Confirmed;
}
