import type { ChartSuggestion } from "../utils/project/index.ts";

export type ProposalPhase = "reading" | "proposing" | "ready" | "failed";
export type FolderReadState = "waiting" | "reading" | "read" | "failed";

export interface FolderRead {
  path: string;
  name: string;
  state: FolderReadState;
  file?: string;
  digest?: string;
  notes?: string;
  /** Why it could not be read, such as Claude Code not being signed in. */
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

/** The chart as Claude is told of it. */
export type ChartNames = { name: string; note: string; teams: { name: string; note: string }[] }[];

export interface ProposedFace {
  icon?: string;
  /** The path of the project's own icon in its folders, which stands in place of `icon`. */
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
  seatChars: number;
  project?: string;
  /** What a project that is not made yet could be called, and the icon it could have. */
  face?: ProposedFace;
  summary?: string;
  suggestions?: ChartSuggestion[];
  failure?: string;
  isRetry?: boolean;
  readMs?: number;
}

export interface OnboardEdits {
  emojis?: Record<string, string>;
  homes?: Record<string, string>;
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
  isGit: boolean;
  hasClaude: boolean;
  hasReadme: boolean;
  heldBy?: ProjectRef;
  inside?: ProjectRef;
}

/** A file that loads into the same agents and is not Sidecar's to edit. */
export interface RuleFile {
  name: string;
  path: string;
}

/** The rules of one level as their file holds them. */
export interface RulePage {
  beside: RuleFile[];
  isDrafting: boolean;
  text: string;
  updatedAt?: string;
}
