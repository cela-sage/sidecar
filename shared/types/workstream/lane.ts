import type { Presence } from "../conversation/status.ts";
import type { HistoryEntry } from "./history.ts";
import type { AskThread, TaskFile } from "./state.ts";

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

export interface PlaceLead {
  key: string;
  name: string;
  presence: Presence;
}

export interface DomainTeam {
  slug: string;
  title: string;
  leads?: PlaceLead[];
  owns?: string;
  seats: TeamSeats[];
}

export interface DomainRow {
  slug: string;
  title: string;
  leads?: PlaceLead[];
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
  isPassedOn?: boolean;
}

export interface LaneWithdrawn extends LaneFiled {
  n: string;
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
  isPassedOn?: boolean;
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
