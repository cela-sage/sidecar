import type { Ask, DismissDetail, DismissRow } from "~~/shared/types/asks";
import type { LiveSession } from "~~/shared/types/conversation/status";
import type { StoppedResult, StoppedRow } from "~~/shared/types/conversation/stopped";
import type { NoticeRaise } from "~~/shared/types/notice";
import type { BlockedRow } from "~~/shared/types/permission";
import type { Question, QuestionOption, QuestionTool } from "~~/shared/types/question";
import type { Project } from "~~/shared/types/workstream/state";
import type { AskedQuestion } from "~/stores/question";
import type { Speaker } from "~/utils/channel/cast";

interface Base {
  id: string;
  at: string;
  name: string;
  where: string;
  project?: string;
  text: string;
  speaker?: Speaker;
}

interface Asking extends Base {
  ref: string;
  key: string;
  tag: string;
  ask: AskedQuestion;
  question: Question;
}

export interface MentionCard extends Base {
  kind: "mention";
  raise: NoticeRaise;
}

export interface QuestionCard extends Asking {
  kind: "question";
}

export interface PermissionCard extends Asking {
  kind: "permission";
  tool: QuestionTool;
  options: QuestionOption[];
}

export interface BlockedCard extends Base {
  kind: "blocked";
  ref: string;
  key: string;
  tag: string;
  line: string;
  row: BlockedRow;
}

export interface EscalationCard extends Base {
  kind: "escalation";
  slug: string;
  thread: string;
  tag: string;
  options: string[];
}

export interface WaitsCard extends Base {
  kind: "waits";
  key: string;
  tag: string;
}

export interface LoginCard extends Base {
  kind: "login";
  ask: string;
}

export interface SetupCard extends Base {
  kind: "setup";
}

export interface TargetLine extends DismissRow {
  speaker?: Speaker;
}

export interface DismissCard extends Base {
  kind: "dismiss";
  tag: string;
  detail: DismissDetail;
  rows: TargetLine[];
  options: string[];
}

export interface StoppedBatch {
  total: number;
  rows: StoppedRow[];
  results: Record<string, StoppedResult>;
  isSending: boolean;
}

export interface StoppedLine {
  key: string;
  name: string;
  where: string;
  project?: string;
  cause: string;
  speaker: Speaker;
  state: "rest" | "sending" | "sent" | "not";
  note?: string;
}

export interface StoppedCard extends Base {
  kind: "stopped";
  tag: string;
  lines: StoppedLine[];
  act: string;
  isMixed: boolean;
  status?: string;
  isSending: boolean;
  pressable: StoppedRow[];
}

export interface SignOffCard extends Base {
  kind: "signOff";
  slug: string;
}

export type StackCard =
  | MentionCard
  | QuestionCard
  | PermissionCard
  | BlockedCard
  | EscalationCard
  | WaitsCard
  | LoginCard
  | SetupCard
  | StoppedCard
  | DismissCard
  | SignOffCard;

export interface Home {
  slug?: string;
  session?: LiveSession;
}

export interface CardsAround {
  sessions: LiveSession[];
  projectOf: (home: Home) => Project | undefined;
  /** A team's or domain's name said in plain words, from its slug. */
  nameOf: (slug: string) => string;
}

export interface CardsInput extends CardsAround {
  asks: Ask[];
  asked: AskedQuestion[];
  askedAt?: Record<string, number>;
  blocked?: BlockedRow[];
  stopped?: { rows: StoppedRow[]; batch?: StoppedBatch };
}
