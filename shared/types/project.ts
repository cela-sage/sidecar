import type { ChartSuggestion, SplitName } from "../utils/project/index.ts";

export type ProposalPhase = "reading" | "proposing" | "ready" | "failed";
export type FolderReadState = "waiting" | "reading" | "read" | "failed";

export interface FolderRead {
  path: string;
  name: string;
  state: FolderReadState;
  file?: string;
  digest?: string;
  notes?: string;
  failure?: string;
  files: number;
}

export interface ProposedDomain {
  name: string;
  note: string;
  folders: string[];
  emoji?: string;
  icon?: string;
  scope?: string;
  word?: string;
}

export interface ProposedTeam {
  slug: string;
  title: string;
  isStray: boolean;
  home?: string;
  scope?: string;
  note?: string;
  isNew?: true;
}

export interface ChartWay {
  split: SplitName;
  why: string;
}

export interface ProposedChart extends ChartWay {
  domains: ProposedDomain[];
  teams: ProposedTeam[];
}

export type ChartNames = { name: string; note: string; teams: { name: string; note: string }[] }[];

export interface ProposedFace {
  icon?: string;
  image?: string;
  name?: string;
  tag?: string;
}

export type ScopeLine =
  | { kind: "note"; note: string }
  | { kind: "block"; text: string }
  | { kind: "done" }
  | { kind: "failed"; failure: string };

export interface RuleReceipt {
  at: number;
  path: string;
  line: number;
}

export type ProposedRule =
  | { state: "drafting" }
  | { state: "drafted"; text: string; receipts: RuleReceipt[] }
  | { state: "none" }
  | { state: "failed"; failure: string };

export interface ProjectProposal {
  id: string;
  phase: ProposalPhase;
  reads: FolderRead[];
  domains: ProposedDomain[];
  teams: ProposedTeam[];
  rule: ProposedRule;
  project?: string;
  face?: ProposedFace;
  summary?: string;
  way?: ChartWay;
  other?: ProposedChart;
  suggestions?: ChartSuggestion[];
  failure?: string;
  isRetry?: boolean;
}

export interface OnboardDocument {
  level: "project" | "domain" | "team";
  name: string;
}

export interface OnboardReport {
  project: string;
  domainsOpened: { slug: string; title: string }[];
  teamsMoved: { slug: string; domain: string }[];
  teamsWithoutHome: string[];
  written: OnboardDocument[];
  kept: OnboardDocument[];
  emojis: { name: string; emoji: string }[];
}

export interface ProjectRef {
  key: string;
  name: string;
}

export interface FolderScan {
  path: string;
  name: string;
  exists: boolean;
  isShut?: true;
  heldBy?: ProjectRef;
}

export interface RuleFile {
  name: string;
  path: string;
}

export interface RulePage {
  beside: RuleFile[];
  isDrafting: boolean;
  text: string;
  updatedAt?: string;
}
