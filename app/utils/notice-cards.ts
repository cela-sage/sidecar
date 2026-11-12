import type { BlockedRow, BlockedState } from "../../shared/types/blocked.ts";
import type { DeskAsk } from "../../shared/types/desk.ts";
import type { NoticeRaise, NoticeRow } from "../../shared/types/notices.ts";
import type { Question, QuestionOption, QuestionTool } from "../../shared/types/question.ts";
import type { LiveSession } from "../../shared/types/session.ts";
import type { StoppedResult, StoppedRow } from "../../shared/types/stopped.ts";
import { Notices } from "../../shared/utils/notices.ts";
import { Faults } from "../../shared/utils/faults.ts";
import { Titles } from "../../shared/utils/titles.ts";
import type { AskedQuestion } from "../stores/questions.ts";
import { ChannelCast, type Speaker } from "./channel-cast.ts";

interface Base {
  id: string;
  at: string;
  name: string;
  where: string;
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
export type LoginCard = Base & { kind: "login" };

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
  MentionCard | QuestionCard | PermissionCard | BlockedCard | EscalationCard | WaitsCard | LoginCard | StoppedCard;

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
}

export interface Home {
  slug?: string;
  token?: string;
}

export interface CardsInput {
  rows: NoticeRow[];
  asks: DeskAsk[];
  asked: AskedQuestion[];
  askedAt?: Record<string, number>;
  blocked?: BlockedRow[];
  login?: { keys: string[]; since?: number };
  stopped?: { rows: StoppedRow[]; batch?: StoppedBatch };
  sessions: LiveSession[];
  projectOf: (home: Home) => string | undefined;
}

type Context = Pick<CardsInput, "sessions" | "projectOf">;

export interface NoticeCardsSpeakerOptions {
  sessions: LiveSession[];
  key: string;
  slug?: string;
}

const speakerOf = ({ sessions, key, slug = "" }: NoticeCardsSpeakerOptions): Speaker =>
  ChannelCast.speaker(ChannelCast.castOf({ slug, members: [], removed: [] }, sessions), key);

export interface NoticeCardsSpeakerByTitleOptions {
  sessions: LiveSession[];
  from?: string;
  slug?: string;
}

const speakerByTitle = ({ sessions, from = "", slug = "" }: NoticeCardsSpeakerByTitleOptions): Speaker => {
  const session = sessions.find((one) => one.key === from || one.name === from);
  if (session) return speakerOf({ sessions, key: session.key, slug });
  const parsed = Titles.parse(from);
  const after = parsed?.role ? parsed.words.slice(parsed.words.indexOf(parsed.role) + 1) : (parsed?.words ?? []);
  const name = (Titles.isSlugged(parsed?.role) ? after.slice(1) : after).join(" ") || from || "An agent";
  return { key: from, kind: "agent", name, work: "", isMember: false, presence: "offline" };
};

const tokenOf = (session: LiveSession | undefined): string | undefined =>
  session?.name ? Titles.parse(session.name)?.token : undefined;

const whereOf = (project: string | undefined, place: string): string => [project, place].filter(Boolean).join(" · ");

export interface NoticeCardsSessionWhereOptions {
  session?: LiveSession;
  context: Context;
  fallback?: string;
}

const sessionWhere = ({ session, context: { projectOf }, fallback = "" }: NoticeCardsSessionWhereOptions): string =>
  whereOf(projectOf({ token: tokenOf(session) }), session ? Notices.whereOf(session) : fallback);

const mentionOf = (row: NoticeRow, { sessions, projectOf }: Context): MentionCard[] => {
  if (row.target.kind !== "raise") return [];
  const { raise } = row.target;
  const speaker = speakerOf({ sessions, key: raise.from, slug: raise.slug });
  const where = whereOf(projectOf({ slug: raise.slug }), row.where);
  return [{ id: row.id, kind: "mention", at: raise.at, name: speaker.name, where, text: row.what, speaker, raise }];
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
    where: sessionWhere({ session, context }),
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
  const line = BLOCK_LINES[row.state] ?? `Auto mode: ${row.reason}. Approving adds no rule.`;
  return [
    {
      id: `blocked:${row.id}:${row.at}`,
      kind: "blocked",
      ref: `blocked:${row.id}`,
      at: new Date(row.at).toISOString(),
      name: speaker.name,
      speaker,
      where: sessionWhere({ session, context }),
      key: row.key,
      tag: row.tool ?? "Bash",
      text: row.command,
      line,
      row,
    },
  ];
};

export interface NoticeCardsDecisionOptions {
  row: NoticeRow;
  asks: DeskAsk[];
  context: Context;
}

const decisionOf = ({ row, asks, context: { sessions, projectOf } }: NoticeCardsDecisionOptions): EscalationCard[] => {
  const ask = asks.find((one) => Notices.askId(one.slug, one.thread) === row.id);
  if (!ask) return [];
  const speaker = speakerByTitle({ sessions, from: ask.from, slug: ask.slug });
  const where = whereOf(projectOf({ slug: ask.slug }), `#${ask.slug}`);
  const tag = ask.kind === "hire" ? "Hire" : "Escalation";
  const { slug, thread, options, question: text } = ask;
  return [
    {
      id: row.id,
      kind: "escalation",
      at: ask.at,
      name: speaker.name,
      speaker,
      where,
      tag,
      text,
      slug,
      thread,
      options,
    },
  ];
};

const waitsOf = (row: NoticeRow, context: Context): WaitsCard[] => {
  if (row.target.kind !== "conversation") return [];
  const { key } = row.target;
  const speaker = speakerOf({ sessions: context.sessions, key });
  const where = sessionWhere({
    session: context.sessions.find((one) => one.key === key),
    context,
    fallback: row.where,
  });
  const text = "Its plan waits on your answer, and only its conversation can take this one.";
  return [{ id: row.id, kind: "waits", at: row.at, name: speaker.name, speaker, where, tag: "Plan", text, key }];
};

const loginOf = ({ keys, since }: NonNullable<CardsInput["login"]>): LoginCard[] => {
  if (!keys.length) return [];
  const many = keys.length > 1;
  const stopped = many ? `${keys.length} conversations stopped` : "1 conversation stopped";
  const text = `Not logged in, so ${stopped}. ${many ? "They send their ask" : "It sends its ask"} again when the login lands.`;
  const at = new Date(since ?? 0).toISOString();
  return [
    {
      id: `login:${since ?? 0}`,
      kind: "login",
      at,
      name: "Claude Code",
      where: many ? `${keys.length} conversations` : "1 conversation",
      text,
    },
  ];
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
    where: sessionWhere({ session, context }),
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
  rows,
  asks,
  asked,
  askedAt = {},
  blocked = [],
  login,
  stopped,
  sessions,
  projectOf,
}: CardsInput): StackCard[] => {
  const context = { sessions, projectOf };
  const asking = new Set(asked.map((one) => one.key));
  const isExplained = ({ target, at }: NoticeRow): boolean =>
    target.kind === "conversation" &&
    (asking.has(target.key) || (askedAt[target.key] ?? 0) >= Date.parse(at) - EXPLAINS_MS);
  return [
    ...rows.flatMap((row): StackCard[] => {
      if (row.kind === "raise") return mentionOf(row, context);
      if (row.kind === "escalation" || row.kind === "hire") return decisionOf({ row, asks, context });
      return row.kind === "prompt" && !isExplained(row) ? waitsOf(row, context) : [];
    }),
    ...asked.flatMap((ask) => askedOf(ask, context)),
    ...blocked.flatMap((row) => blockedOf(row, context)),
    ...(login ? loginOf(login) : []),
    ...(stopped ? stoppedOf(stopped, context) : []),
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
