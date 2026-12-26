import type { AccountChange } from "./account.ts";
import type { ClaudeSetup, ClaudeState, ClaudeUpdated } from "./claude.ts";
import type { DockTab } from "./dock.ts";
import type { Question } from "./question.ts";
import type { WindowSettings } from "./settings.ts";
import type { Presence, Moved, SessionAgentChange } from "./conversation/status.ts";
import type { DismissKind } from "./asks.ts";
import type { AskKind, TaskState, Who } from "./workstream/state.ts";
import type { Busy } from "../utils/conversation/busy.ts";

export interface Topics {
  "artifact.created": { slug: string; title: string; path: string };
  /** A page, a ticket or a file in the catalogue was made, changed or went away. */
  "catalogue.changed": Record<string, never>;
  "task.changed": { slug: string; state: TaskState };
  "task.escalated": { slug: string; title: string; thread: string; kind: AskKind; question: string };
  "task.decided": { slug: string; thread: string; text: string; who: Who };
  "ticket.chat": { slug: string; live: boolean };
  "dock.changed": { tabs: DockTab[] };
  "runs.changed": { project: string };
  "projects.changed": Record<string, never>;
  "dismissal.changed": DismissalChanged;
  /** Chief of Staff was asked for a new project, which the window opens. */
  "project.asked": { project?: string };
  /** A setting was changed, with what the window itself keeps of it. */
  "settings.changed": WindowSettings;
  "rule.changed": { project: string; domain?: string; team?: string };
  "proposal.changed": { id: string };
  "shell.changed": { key: string; id: string };
  "git.changed": { key: string };
  /** Something was written in the folder a conversation works in, or in its git, and git ignores none of it. */
  "folder.changed": FolderChanged;
  /** A conversation or one of its agents wrote to its transcript. */
  "transcript.changed": { key: string };
  "blocked.changed": Record<string, never>;
  "conversation.changed": Busy & { key: string; presence: Presence };
  /** The rows of the list that moved, whatever in them did. */
  "session.changed": { keys: string[] };
  /** Whose commands or agents in the background started, ended or were named. */
  "background.changed": { keys: string[] };
  "conversation.unseen": ConversationUnseen;
  "agent.changed": SessionAgentChange & { key: string };
  "question.changed": QuestionChanged;
  "login.changed": LoginChanged;
  "message.landed": { key: string; text: string; via?: "channel" };
  /** With no key, every conversation's. */
  "commands.changed": { key?: string };
  "usage.changed": { key: string };
  "relay.sent": RelaySent;
  "channel.changed": { slug: string } & ChannelSummary;
  "channel.raised": ChannelRaised;
  /** A little one started, is done, went home or was written to again. */
  "helper.changed": { id: string };
  "notices.changed": Record<string, never>;
  "look.changed": { project: string };
  "press.changed": { key: string };
  "reaction.changed": { key: string };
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
  /** The folders where a file came or went, and none said where they are too many to name. */
  dirs?: string[];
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

/** What the user agreed to remove starts to go, or stops halfway and stays. */
export interface DismissalChanged {
  kind: DismissKind;
  target: string;
  name: string;
  /** Every conversation that goes with it. */
  goes: string[];
  /** The teams that go with a domain. */
  teams: string[];
  state: "started" | "stopped" | "done";
  why?: string;
}

/** Unseen since the turn that ended at `endedAt`, seen once a frame comes without it. */
export interface Unseen {
  /** When the turn nobody looked at yet ended. */
  endedAt: number;
  /** Since when the agent writes to the user unasked, where it does. */
  firstAt?: number;
}

export interface ConversationUnseen {
  key: string;
  unseen?: Unseen;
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

export type Topic = keyof Topics;

/** The topics that say which conversations they are about. */
export type KeyedTopic = {
  [T in Topic]: Topics[T] extends { key: string } | { keys: string[] } ? T : never;
}[Topic];

// Kafka's convention: the offset is where the next event starts, so a consumer resumes from the last one it handled.
export type SidecarEvent<T extends Topic = Topic> = {
  [K in T]: { topic: K; key?: string; at: string; offset: number; data: Topics[K] };
}[T];
