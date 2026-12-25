import type { AccountChange } from "./account.ts";
import type { ClaudeState, ClaudeUpdated } from "./claude.ts";
import type { DockTab } from "./dock.ts";
import type { Question } from "./question.ts";
import type { Presence, Moved, SessionAgentChange } from "./conversation/status.ts";
import type { AskKind, TaskState, Who } from "./workstream/state.ts";
import type { Busy } from "../utils/conversation/busy.ts";

export interface Topics {
  /** A link an agent wrote lists beside its pages, and is news to nobody. */
  "artifact.created": { slug: string; title: string; path: string; isLink?: true };
  "task.changed": { slug: string; state: TaskState };
  "task.escalated": { slug: string; title: string; thread: string; kind: AskKind; question: string };
  "task.decided": { slug: string; thread: string; text: string; who: Who };
  "ticket.chat": { slug: string; live: boolean };
  "terminal.changed": TerminalState;
  "dock.changed": { tabs: DockTab[] };
  "runs.changed": { project: string };
  "projects.changed": Record<string, never>;
  "rule.changed": { project: string; domain?: string; team?: string };
  "proposal.changed": { id: string };
  "shell.changed": { key: string; id: string };
  "git.changed": { key: string };
  "blocked.changed": Record<string, never>;
  "conversation.changed": Busy & { key: string; presence: Presence };
  "conversation.unseen": ConversationUnseen;
  "agent.changed": SessionAgentChange & { key: string };
  "question.changed": QuestionChanged;
  "login.changed": LoginChanged;
  "message.landed": { key: string; text: string; via?: "channel" };
  /** With no key, every conversation's. */
  "commands.changed": { key?: string };
  "usage.changed": { key: string };
  "relay.sent": RelaySent;
  "board.changed": { slug: string };
  "domain-board.changed": { key: string };
  "channel.changed": { slug: string } & ChannelSummary;
  "channel.raised": ChannelRaised;
  /** A little Chief of Staff started, is done, went home or was written to again. */
  "helper.changed": { id: string };
  "notices.changed": Record<string, never>;
  "press.changed": { key: string };
  "reaction.changed": { key: string };
  "session.spawned": { key: string; by: string };
  "session.moved": Moved;
  "conversation.rewound": { key: string };
  "account.changed": AccountChange;
  "claude.changed": ClaudeState;
  "claude.updated": ClaudeUpdated;
}

export interface ChannelSummary {
  raised: number;
  /** The last post by anyone but the user, which is what can be unread. */
  latest?: { at: string; by: string };
  /** The last post by anyone, as its row in the sidebar says it. */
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

/** Unseen since the turn that ended at `endedAt`, seen once a frame comes without it. */
export interface ConversationUnseen {
  key: string;
  endedAt?: number;
}

/** Open while `questions` is there, settled once a frame comes without it. */
export interface QuestionChanged {
  key: string;
  ref: string;
  questions?: Question[];
}

/** Every conversation a missing login has stopped, whole each time, and since when the first one waits. */
export interface LoginChanged {
  keys: string[];
  since?: number;
}

export interface TerminalHeld {
  key: string;
  name?: string;
}

export interface TerminalState {
  following: boolean;
  held?: TerminalHeld;
}

export type Topic = keyof Topics;

// Kafka's convention: the offset is where the next event starts, so a consumer resumes from the last one it handled.
export type SidecarEvent<T extends Topic = Topic> = {
  [K in T]: { topic: K; key?: string; at: string; offset: number; data: Topics[K] };
}[T];
