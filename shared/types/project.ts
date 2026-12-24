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

export interface RuleStackRow {
  id: string;
  name: string;
  who: string;
  text: string;
  isLocked: boolean;
  isLoaded: boolean;
  path?: string;
  domain?: string;
  team?: string;
}

export interface RuleAnswer {
  question: string;
  answer: string;
  seat: string;
  from: { n: number; name: string; who: string }[];
}

export interface RuleStack {
  seat: string;
  isDrafting: boolean;
  rows: RuleStackRow[];
}
