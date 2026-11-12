export const ChatWho = ["you", "assistant"] as const;
export type ChatWho = (typeof ChatWho)[number];

export interface TicketChatTurn {
  at: string;
  who: ChatWho;
  text: string;
  proposal?: string;
  failed?: true;
}

export interface TicketChat {
  turns: TicketChatTurn[];
  isLive: boolean;
  used: number;
  limit: number;
}
