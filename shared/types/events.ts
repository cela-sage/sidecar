import type { AccountChange } from "./account.ts";
import type { ClaudeSetup, ClaudeState, ClaudeUpdated } from "./claude.ts";
import type { DockTab } from "./dock.ts";
import type { PullState } from "./pull.ts";
import type { Question } from "./question.ts";
import type { WindowSettings } from "./settings.ts";
import type { Presence, Moved, SessionAgentChange } from "./conversation/status.ts";
import type { DismissKind } from "./asks.ts";
import type { AskKind, TaskState, Who } from "./workstream/state.ts";
import type { Busy } from "../utils/conversation/busy.ts";

export interface Topics {
  "artifact.created": { slug: string; title: string; path: string };
  "catalogue.changed": Record<string, never>;
  "task.changed": { slug: string; state: TaskState };
  "task.escalated": { slug: string; title: string; thread: string; kind: AskKind; question: string };
  "task.decided": { slug: string; thread: string; text: string; who: Who };
  "ticket.chat": { slug: string; live: boolean };
  "ticket.tasks": { slug: string };
  "ticket.still": { slug: string };
  "dock.changed": { tabs: DockTab[] };
  "runs.changed": { project: string };
  "projects.changed": Record<string, never>;
  "dismissal.changed": DismissalChanged;
  "trust.changed": Record<string, never>;
  "project.asked": { project?: string };
  "settings.changed": WindowSettings;
  "rule.changed": { project: string; domain?: string; team?: string };
  "proposal.changed": { id: string };
  "shell.changed": { key: string; id: string };
  "output.changed": { key: string; id: string };
  "git.changed": { key: string };
  "folder.changed": FolderChanged;
  "transcript.changed": { key: string };
  "blocked.changed": Record<string, never>;
  "conversation.changed": Busy & { key: string; presence: Presence; napping?: true };
  "session.changed": { keys: string[] };
  "background.changed": { keys: string[] };
  "conversation.quiet": { key: string; since: number };
  "conversation.unseen": ConversationUnseen;
  "agent.changed": SessionAgentChange & { key: string };
  "question.changed": QuestionChanged;
  "login.changed": LoginChanged;
  "message.landed": { key: string; text: string; via?: "channel" };
  "commands.changed": { key?: string };
  "usage.changed": { key: string };
  "plan.due": Record<string, never>;
  "relay.sent": RelaySent;
  "channel.changed": { slug: string } & ChannelSummary;
  "channel.raised": ChannelRaised;
  "helper.changed": { id: string };
  "offline.changed": Record<string, never>;
  "notices.changed": Record<string, never>;
  "look.changed": { project: string };
  "press.changed": { key: string };
  "pull.changed": { of: string; state: PullState };
  "github.changed": { of: string };
  "wait.changed": { key: string };
  "routine.changed": { id: string };
  "reaction.changed": { key: string };
  "memory.changed": { keys: string[] };
  "session.spawned": { key: string; by: string };
  "session.moved": Moved;
  "session.removed": { key: string };
  "conversation.rewound": { key: string };
  "account.changed": AccountChange;
  "claude.changed": ClaudeState;
  "claude.updated": ClaudeUpdated;
  "setup.changed": ClaudeSetup;
}

export interface FolderChanged {
  key: string;
  dirs?: string[];
}

export interface ChannelSummary {
  raised: number;
  latest?: { at: string; by: string };
  forUser?: { at: string; by: string };
  said?: { at: string; by: string; text: string };
  raiser?: string;
}

export interface ChannelRaised {
  slug: string;
  title: string;
  post: string;
  from: string;
  text: string;
}

export interface RelaySent {
  from: string;
  to: string;
  text: string;
  slug?: string;
}

export interface DismissalChanged {
  kind: DismissKind;
  target: string;
  name: string;
  goes: string[];
  teams: string[];
  state: "started" | "stopped" | "done";
  why?: string;
}

export interface Unseen {
  endedAt: number;
  firstAt?: number;
}

export interface ConversationUnseen {
  key: string;
  unseen?: Unseen;
}

export interface QuestionChanged {
  key: string;
  ref: string;
  questions?: Question[];
}

export interface LoginChanged {
  keys: string[];
  since?: number;
}

export type Topic = keyof Topics;

export type KeyedTopic = {
  [T in Topic]: Topics[T] extends { key: string } | { keys: string[] } ? T : never;
}[Topic];

// Kafka's convention: the offset is where the next event starts, so a consumer resumes from the last one it handled.
export type SidecarEvent<T extends Topic = Topic> = {
  [K in T]: { topic: K; key?: string; at: string; offset: number; data: Topics[K] };
}[T];
