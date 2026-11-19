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

export interface TicketComment {
  at: string;
  text: string;
}
