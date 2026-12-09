import type { HistoryEntry } from "../../shared/types/history.ts";
import type { AskThread, TaskFile } from "../../shared/types/task.ts";

export interface LaneFiled {
  file: TaskFile;
}

export interface TeamSeats {
  seat: string;
  held: number;
  cap: number;
}

export interface LanePlace {
  domain?: string;
  seats: TeamSeats[];
}

export interface LaneShown extends LaneFiled {
  entries: HistoryEntry[];
  asks: AskThread[];
  place?: LanePlace;
}

export interface DomainTeam {
  slug: string;
  title: string;
  owns?: string;
  seats: TeamSeats[];
}

export interface DomainRow {
  slug: string;
  title: string;
  note?: string;
  owns?: string;
  teams: DomainTeam[];
}

export interface DomainsListed {
  project: string;
  domains: DomainRow[];
}

export interface LaneAsked extends LaneFiled {
  n: string;
  decisions: HistoryEntry[];
  raised: "page" | "mac";
}

export interface LaneDecided extends LaneFiled {
  text: string;
  told: boolean;
  asker?: string;
}

export type RaiseOutcome = "raised" | "untold" | "already";

export interface LaneRaised extends LaneFiled {
  key: string;
  model: string;
  effort: string;
  line: number;
  outcome: RaiseOutcome;
}

export interface LaneJudged extends LaneFiled {
  settled?: LaneDecided;
}

export interface LaneCreated {
  slug: string;
  team?: string;
  thread?: string;
  backlog?: string;
  routed?: boolean;
  assign?: string[];
}

export interface LaneHeard {
  slugs: string[];
}
