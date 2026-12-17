export type BoardStatus = "pending" | "in_progress" | "completed";

export interface BoardItem {
  id: string;
  subject: string;
  status: BoardStatus;
  doing?: string;
  owner?: string;
}

export interface TeamTask extends BoardItem {
  isVerifying?: true;
}

export interface TeamBoard {
  slug: string;
  lead?: string;
  tasks: TeamTask[];
  runBy?: string;
}

export interface DomainList {
  lead: string;
  tasks: BoardItem[];
}

export interface DomainTeam {
  slug: string;
  title: string;
  verified: number;
  total: number;
  hasLead: boolean;
}

export interface DomainBoard {
  slug: string;
  lists: DomainList[];
  teams: DomainTeam[];
}

export interface BoardsRead {
  teams: Record<string, TeamBoard>;
  domains: Record<string, DomainBoard>;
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
