import type { Who } from "./workstream/state.ts";

export const ChatWho = ["you", "assistant"] as const;
export type ChatWho = (typeof ChatWho)[number];

export interface TicketChatTurn {
  at: string;
  who: ChatWho;
  text: string;
  /** The answers offered to press under a question. */
  options?: string[];
  proposal?: string;
  wrote?: true;
  failed?: true;
}

export interface TicketChat {
  turns: TicketChatTurn[];
  isLive: boolean;
}

export const CommentKind = ["handoff", "qa", "needs-you", "receipt"] as const;
export type CommentKind = (typeof CommentKind)[number];

export interface TicketAttachment {
  name: string;
  path: string;
  src: string;
  size?: number;
}

export interface TicketComment {
  id: string;
  at: string;
  who: Who;
  from?: string;
  key?: string;
  kind?: CommentKind;
  text: string;
  attachments?: TicketAttachment[];
}

/** What was said on a ticket, and the names of the agents the last words did not reach. */
export interface TicketCommented {
  comments: TicketComment[];
  missed: string[];
}
