import type { Who } from "./workstream/state.ts";

export const ChatWho = ["you", "assistant"] as const;
export type ChatWho = (typeof ChatWho)[number];

export interface TicketChatTurn {
  at: string;
  who: ChatWho;
  text: string;
  proposal?: string;
  wrote?: true;
  failed?: true;
}

export interface TicketChatPick {
  model: string;
  effort?: string;
}

export interface TicketChat extends TicketChatPick {
  turns: TicketChatTurn[];
  isLive: boolean;
  used: number;
  limit: number;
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
