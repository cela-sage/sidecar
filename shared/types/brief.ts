import type { Presence, SessionStatus } from "./conversation/status.ts";
import type { TaskState } from "./workstream/state.ts";

export interface BriefPerson {
  key: string;
  name: string;
  seat: string;
  title: string;
  presence: Presence;
  status?: SessionStatus;
}

export interface BriefAccountable extends BriefPerson {
  leads?: string;
}

export interface BriefVacant {
  domains: string[];
  teams: string[];
}

export interface BriefLead extends Partial<Pick<BriefPerson, "key" | "presence">> {
  name: string;
}

export interface BriefWorkstream {
  slug: string;
  title: string;
  state: TaskState;
  isPermanent: boolean;
  crew: BriefPerson[];
}

export interface BriefDomain {
  name: string;
  teams: BriefWorkstream[];
}

interface OnWorkstream {
  slug: string;
  title: string;
}

interface AskWaiting extends OnWorkstream {
  n: number;
  by?: string;
  text: string;
  options: string[];
  verdict?: string;
}

export type BriefWaiting =
  | (OnWorkstream & { kind: "raise"; post: string; by: string; text: string; at: string })
  | (AskWaiting & { kind: "escalation" })
  | (AskWaiting & { kind: "hire" })
  | (OnWorkstream & { kind: "finished" })
  | (OnWorkstream & { kind: "note"; text: string })
  | { kind: "prompt"; key: string; name: string; text: string };

export interface BriefDecision extends OnWorkstream {
  at: string;
  text: string;
  question?: string;
  recordedBy?: string;
}

export interface BriefDigestLine {
  text: string;
  ids: string[];
}

export type BriefDigest = OnWorkstream & { posts: number } & (
    | { state: "written"; lines: BriefDigestLine[]; at: string }
    | { state: "pending" }
    | { state: "failed"; reason: string }
  );

export type BriefPurposeSource = "rule" | "CLAUDE.md";

export interface BriefCard {
  key?: string;
  name: string;
  token?: string;
  purpose?: string;
  purposeSource?: BriefPurposeSource;
  lead?: BriefLead;
  accountable: BriefAccountable[];
  vacant: BriefVacant;
  domains: BriefDomain[];
  workstreams: BriefWorkstream[];
  waiting: BriefWaiting[];
  decisions: BriefDecision[];
  digests: BriefDigest[];
  quiet: string[];
}

export interface Brief {
  now: string;
  since: string;
  cards: BriefCard[];
}
