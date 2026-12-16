import type { Ask, AskOf, DismissDetail, DismissRow } from "../../../shared/types/asks.ts";
import type { BlockedRow, BlockedState } from "../../../shared/types/permission.ts";
import type { NoticeRaise } from "../../../shared/types/notice.ts";
import type { Question, QuestionOption, QuestionTool } from "../../../shared/types/question.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { StoppedResult, StoppedRow } from "../../../shared/types/conversation/stopped.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { Notices } from "../../../shared/utils/notice.ts";
import { Faults } from "../../../shared/utils/conversation/fault.ts";
import type { AskedQuestion } from "../../stores/question.ts";
import { Blocked } from "../blocked.ts";
import { ChannelCast, type Speaker } from "../channel/cast.ts";

interface Base {
  id: string;
  at: string;
  name: string;
  where: string;
  project?: string;
  text: string;
  speaker?: Speaker;
}

export type MentionCard = Base & { kind: "mention"; raise: NoticeRaise; emoji?: string };
interface Asking extends Base {
  ref: string;
  key: string;
  tag: string;
  ask: AskedQuestion;
  question: Question;
}

export type QuestionCard = Asking & { kind: "question" };
export type PermissionCard = Asking & { kind: "permission"; tool: QuestionTool; options: QuestionOption[] };
export type BlockedCard = Base & {
  kind: "blocked";
  ref: string;
  key: string;
  tag: string;
  line: string;
  row: BlockedRow;
};
export type EscalationCard = Base & {
  kind: "escalation";
  slug: string;
  thread: string;
  tag: string;
  options: string[];
};
export type WaitsCard = Base & { kind: "waits"; key: string; tag: string };
export type LoginCard = Base & { kind: "login"; ask: string };
export type TargetLine = DismissRow & { speaker?: Speaker };
export type DismissCard = Base & {
  kind: "dismiss";
  tag: string;
  detail: DismissDetail;
  rows: TargetLine[];
  options: string[];
};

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

export type StoppedCard = Base & {
  kind: "stopped";
  tag: string;
  lines: StoppedLine[];
  act: string;
  isMixed: boolean;
  status?: string;
  isSending: boolean;
  pressable: StoppedRow[];
};

export type StackCard =
  | MentionCard
  | QuestionCard
  | PermissionCard
  | BlockedCard
  | EscalationCard
  | WaitsCard
  | LoginCard
  | StoppedCard
  | DismissCard;

const EXPLAINS_MS = 5000;
const BLOCK_RAISED_MS = 60 * 60 * 1000;
const MISSED = "It didn't reach the question, so pick again or open the conversation.";
const BLOCK_LINES: Partial<Record<BlockedState, string>> = {
  approved: "Approved. It retries when this turn ends, and auto mode checks it again.",
  retrying: "A turn started there, and auto mode checks it again.",
  refused: "Auto mode refused it again, so it stays in Recently blocked.",
  letgo: "The model didn't retry it, so it stays in Recently blocked.",
};

export interface Choice {
  label: string;
  tip?: string;
  isInk?: boolean;
  isAsleep?: boolean;
  isTouch?: boolean;
}

export interface Home {
  slug?: string;
  session?: LiveSession;
}

export interface CardsInput {
  asks: Ask[];
  asked: AskedQuestion[];
  askedAt?: Record<string, number>;
  blocked?: BlockedRow[];
  stopped?: { rows: StoppedRow[]; batch?: StoppedBatch };
  sessions: LiveSession[];
  projectOf: (home: Home) => Project | undefined;
  /** A team's or domain's name said in plain words, from its slug. */
  nameOf: (slug: string) => string;
}

type Context = Pick<CardsInput, "sessions" | "projectOf" | "nameOf">;

export interface NoticeCardsSpeakerOptions {
  sessions: LiveSession[];
  key: string;
}

const speakerOf = ({ sessions, key }: NoticeCardsSpeakerOptions): Speaker =>
  ChannelCast.speaker(ChannelCast.castOf({ members: [], removed: [] }, sessions), key);

export interface NoticeCardsSpeakerByTitleOptions {
  sessions: LiveSession[];
  from?: string;
}

const speakerByTitle = ({ sessions, from = "" }: NoticeCardsSpeakerByTitleOptions): Speaker => {
  const session = sessions.find((one) => one.key === from || one.name === from);
  if (session) return speakerOf({ sessions, key: session.key });
  const name = from || "An agent";
  return { key: from, kind: "agent", name, work: "", isMember: false, presence: "offline" };
};

interface Place {
  where: string;
  project?: string;
}

const placed = (project: Project | undefined, place: string): Place => ({
  where: [project?.name, place].filter(Boolean).join(" · "),
  ...(project ? { project: project.key } : {}),
});

export interface NoticeCardsSessionPlaceOptions {
  session?: LiveSession;
  context: Context;
  fallback?: string;
}

const sessionPlace = ({ session, context: { projectOf }, fallback = "" }: NoticeCardsSessionPlaceOptions): Place =>
  placed(session && projectOf({ session }), session ? Notices.whereOf(session) : fallback);

const mentionOf = (
  { id, what, detail: raise }: AskOf<"mention">,
  { sessions, projectOf, nameOf }: Context,
): MentionCard => {
  const removed = raise.speaker ? [{ key: raise.from, ...raise.speaker }] : [];
  const speaker = ChannelCast.speaker(ChannelCast.castOf({ members: [], removed }, sessions), raise.from);
  const place = placed(projectOf({ slug: raise.slug }), `# ${nameOf(raise.slug)}`);
  return { id, kind: "mention", at: raise.at, name: speaker.name, ...place, text: what, speaker, raise };
};

const stepOf = (ask: AskedQuestion): { question: Question; tag: string } | undefined => {
  const at = ask.questions.findIndex((one) => !ask.picks[one.question]);
  const question = ask.questions[at < 0 ? ask.questions.length - 1 : at];
  if (!question) return undefined;
  const parts = [
    question.header,
    ask.questions.length > 1 ? `${Math.max(at, 0) + 1} of ${ask.questions.length}` : "",
    question.multi ? "pick any" : "",
  ];
  return { question, tag: parts.filter(Boolean).join(" · ") };
};

const askedOf = (ask: AskedQuestion, context: Context): StackCard[] => {
  const step = stepOf(ask);
  if (!step) return [];
  const session = context.sessions.find((one) => one.key === ask.key);
  const speaker = speakerOf({ sessions: context.sessions, key: ask.key });
  const { question } = step;
  const base = {
    id: `question:${ask.ref}`,
    at: ask.at,
    name: speaker.name,
    speaker,
    ...sessionPlace({ session, context }),
    ref: ask.ref,
    key: ask.key,
    ask,
    question,
  };
  if (question.tool)
    return [
      {
        ...base,
        kind: "permission",
        tag: question.tool.name,
        text: question.tool.input,
        tool: question.tool,
        options: question.options,
      },
    ];
  return [{ ...base, kind: "question", tag: step.tag, text: question.question }];
};

// A block more than an hour old is for the list, or the first load after a release would raise a month of them.
const blockedOf = (row: BlockedRow, context: Context): BlockedCard[] => {
  if (row.isGone || Date.now() - row.at > BLOCK_RAISED_MS) return [];
  const speaker = speakerOf({ sessions: context.sessions, key: row.key });
  const session = context.sessions.find((one) => one.key === row.key);
  const line = BLOCK_LINES[row.state] ?? `Auto mode: ${Blocked.categoryOf(row.reason)}. Approving adds no rule.`;
  return [
    {
      id: `blocked:${row.id}:${row.at}`,
      kind: "blocked",
      ref: `blocked:${row.id}`,
      at: new Date(row.at).toISOString(),
      name: speaker.name,
      speaker,
      ...sessionPlace({ session, context }),
      key: row.key,
      tag: row.tool ?? "Bash",
      text: row.command,
      line,
      row,
    },
  ];
};

const decisionOf = (
  { id, detail: ask }: AskOf<"escalation" | "hire">,
  { sessions, projectOf, nameOf }: Context,
): EscalationCard => {
  const speaker = speakerByTitle({ sessions, from: ask.from });
  const place = placed(projectOf({ slug: ask.slug }), `# ${nameOf(ask.slug)}`);
  const tag = ask.kind === "hire" ? "Hire" : "Escalation";
  const { slug, thread, options, question: text } = ask;
  return {
    id,
    kind: "escalation",
    at: ask.at,
    name: speaker.name,
    speaker,
    ...place,
    tag,
    text,
    slug,
    thread,
    options,
  };
};

const waitsOf = ({ id, at, detail: { key } }: AskOf<"prompt">, context: Context): WaitsCard => {
  const speaker = speakerOf({ sessions: context.sessions, key });
  const place = sessionPlace({ session: context.sessions.find((one) => one.key === key), context });
  const text = "Its plan waits on your answer, and only its conversation can take this one.";
  return { id, kind: "waits", at, name: speaker.name, speaker, ...place, tag: "Plan", text, key };
};

const loginOf = (asks: AskOf<"login">[]): LoginCard[] => {
  const [first] = asks;
  if (!first) return [];
  const since = Math.min(...asks.map(({ detail }) => detail.since));
  const many = asks.length > 1;
  const stopped = many ? `${asks.length} conversations stopped` : "1 conversation stopped";
  const text = `Not logged in, so ${stopped}. ${many ? "They send their ask" : "It sends its ask"} again when the login lands.`;
  return [
    {
      id: `login:${since}`,
      kind: "login",
      ask: first.id,
      at: new Date(since).toISOString(),
      name: "Claude Code",
      where: many ? `${asks.length} conversations` : "1 conversation",
      text,
    },
  ];
};

const dismissOf = ({ id, at, from = "", detail, options = [] }: AskOf<"dismiss">, context: Context): DismissCard => {
  const speaker = speakerOf({ sessions: context.sessions, key: from });
  const place = sessionPlace({ session: context.sessions.find((one) => one.key === from), context });
  const rows = detail.rows.map((row) =>
    row.isPlace ? row : { ...row, speaker: speakerOf({ sessions: context.sessions, key: row.key }) },
  );
  return {
    id,
    kind: "dismiss",
    at,
    name: speaker.name,
    speaker,
    ...place,
    tag: "Dismiss",
    text: detail.reason,
    detail,
    rows,
    options: options.map((one) => one.label),
  };
};

export interface NoticeCardsLineOfStoppedOptions {
  row: StoppedRow;
  batch?: StoppedBatch;
  context: Context;
}

const lineOfStopped = ({ row, batch, context }: NoticeCardsLineOfStoppedOptions): StoppedLine => {
  const speaker = speakerOf({ sessions: context.sessions, key: row.key });
  const session = context.sessions.find((one) => one.key === row.key);
  const result = batch?.results[row.key];
  const base = {
    key: row.key,
    name: speaker.name,
    ...sessionPlace({ session, context }),
    speaker,
    cause: Faults.shortOf(row.words),
  };
  if (batch?.isSending) return { ...base, state: "sending" };
  if (!result) return { ...base, state: "rest" };
  return result.isSent
    ? { ...base, state: "sent", note: "Sent" }
    : { ...base, state: "not", note: Faults.NOT_SENT[result.why ?? "moved"] };
};

const statusOfStopped = (batch: StoppedBatch, lines: StoppedLine[]): string | undefined => {
  if (batch.isSending) return "Sending continue";
  const sent = lines.filter((one) => one.state === "sent").length;
  const failed = batch.rows.filter((one) => batch.results[one.key]?.why === "failed");
  if (failed.length) {
    const names = failed.map((one) => lines.find((line) => line.key === one.key)?.name ?? "A conversation");
    return `Sent continue to ${batch.rows.length - failed.length} of ${batch.total}, and ${names.join(", ")} didn't arrive`;
  }
  if (batch.total > 1)
    return sent ? `Sent continue to ${sent} of ${batch.total}` : "Nothing was sent, because they all moved on";
  return undefined;
};

const stoppedOf = ({ rows, batch }: NonNullable<CardsInput["stopped"]>, context: Context): StoppedCard[] => {
  const shown = batch
    ? batch.rows.filter((one) => batch.results[one.key]?.why === "failed" || !hasFailed(batch))
    : rows;
  if (!shown.length) return [];
  const lines = shown.map((row) => lineOfStopped({ row, batch, context }));
  const [first] = lines;
  const many = lines.length > 1;
  const causes = new Set(lines.map((one) => one.cause));
  const [project, ...others] = new Set(lines.map((one) => one.project));
  const text =
    !many || causes.size === 1 ? (first?.cause ?? "") : `${lines.length} conversations stopped, for different causes`;
  const newest = Math.max(...shown.map((one) => one.at));
  const actOne = batch && hasFailed(batch) ? "Continue 1" : "Continue";
  const pressable = batch
    ? shown.filter((one) => batch.results[one.key]?.why === "failed" || !batch.results[one.key])
    : shown;
  return [
    {
      id: "stopped",
      kind: "stopped",
      at: new Date(newest).toISOString(),
      name: many ? "Claude Code" : (first?.name ?? "Claude Code"),
      ...(!many && first ? { speaker: first.speaker } : {}),
      where: many ? `${lines.length} conversations` : (first?.where ?? ""),
      ...(project && !others.length ? { project } : {}),
      tag: "Stopped",
      text,
      lines,
      act: many ? `Continue all ${lines.length}` : actOne,
      isMixed: many && causes.size > 1,
      status: batch ? statusOfStopped(batch, lines) : undefined,
      isSending: !!batch?.isSending,
      pressable,
    },
  ];
};

const hasFailed = (batch: StoppedBatch): boolean => Object.values(batch.results).some((one) => one.why === "failed");

const cardsOf = ({
  asks,
  asked,
  askedAt = {},
  blocked = [],
  stopped,
  sessions,
  projectOf,
  nameOf,
}: CardsInput): StackCard[] => {
  const context = { sessions, projectOf, nameOf };
  const ids = new Set(asks.map((one) => one.id));
  const asking = new Set(asked.map((one) => one.key));
  const isExplained = ({ detail: { key }, at }: AskOf<"prompt">): boolean =>
    asking.has(key) || (askedAt[key] ?? 0) >= Date.parse(at) - EXPLAINS_MS;
  const stoppedRows = stopped?.rows.filter((row) => ids.has(Notices.stoppedId(row.key, row.at))) ?? [];
  return [
    ...asks.flatMap((ask): StackCard[] => {
      if (ask.kind === "mention") return [mentionOf(ask, context)];
      if (ask.kind === "escalation" || ask.kind === "hire") return [decisionOf(ask, context)];
      if (ask.kind === "dismiss") return [dismissOf(ask, context)];
      return ask.kind === "prompt" && !isExplained(ask) ? [waitsOf(ask, context)] : [];
    }),
    ...asked.filter((one) => ids.has(Notices.questionId(one.ref))).flatMap((ask) => askedOf(ask, context)),
    ...blocked.filter((row) => ids.has(Notices.blockId(row.id, row.at))).flatMap((row) => blockedOf(row, context)),
    ...loginOf(asks.filter((one): one is AskOf<"login"> => one.kind === "login")),
    ...(stopped ? stoppedOf({ ...stopped, rows: stoppedRows }, context) : []),
  ];
};

const lineOf = (card: StackCard): string | undefined => {
  if (card.kind === "stopped") return card.status;
  if (card.kind === "blocked") return card.line;
  if (card.kind !== "permission" && card.kind !== "question") return undefined;
  const { isAnswering, isAsking, isMissed, refusal } = card.ask;
  if (isAnswering) return isAsking ? "Waiting for your fingerprint." : "Answering it";
  if (refusal) return `${refusal} Allow once still works.`;
  return isMissed ? MISSED : card.question.line;
};

export const NoticeCards = { cardsOf, lineOf };
