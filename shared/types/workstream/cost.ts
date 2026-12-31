export interface TicketSpender {
  name: string;
  usd: number;
}

export interface TicketCost {
  usd: number;
  ms: number;
  agents: TicketSpender[];
}
