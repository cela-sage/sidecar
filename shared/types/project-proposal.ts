export type ProposalPhase = "reading" | "proposing" | "ready" | "failed";
export type FolderReadState = "waiting" | "reading" | "read" | "failed";

export interface FolderRead {
  path: string;
  name: string;
  state: FolderReadState;
  file?: string;
  digest?: string;
  notes?: string;
  files: number;
}

export interface ProposedDomain {
  name: string;
  note: string;
  folders: string[];
}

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
  rule: ProposedRule;
  seatChars: number;
  summary?: string;
  failure?: string;
  isRetry?: boolean;
  readMs?: number;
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
  isDraft: boolean;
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
