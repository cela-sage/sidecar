export type BoardStatus = "pending" | "in_progress" | "completed";

export interface BoardItem {
  id: string;
  subject: string;
  status: BoardStatus;
  doing?: string;
}

export interface TurnLive {
  startedAt: number;
  own: number;
  agents: number;
  agentTokens: number;
}

export type RunningKind = "agent" | "shell";

export interface RunningRow {
  id: string;
  kind: RunningKind;
  name: string;
  startedAt?: number;
  tokens?: number;
  canStop: boolean;
}

export interface TurnRequest {
  label: string;
  url: string;
}

export interface TurnState {
  board: BoardItem[];
  running: RunningRow[];
  usd: number;
  branch?: string;
  request?: TurnRequest;
  live?: TurnLive;
  endedAt?: number;
}

export interface WorkedTurn {
  at: number;
  until: number;
  ms: number;
  isOpen: boolean;
  isStopped: boolean;
  own: number;
  agents: number;
  agentTokens: number;
  newInput: number;
  cacheReads: number;
  usd: number;
  pricedAs?: string;
}
