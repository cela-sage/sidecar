import { Json } from "../../../../lib/json.ts";
import { splitLines } from "../../../../lib/text.ts";
import type { TurnRequest } from "../../../../shared/types/conversation/turn/state.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { readRange, type TranscriptRef } from "../list/transcripts.ts";
import { entryTurns } from "../row/entry.ts";
import type { ConversationTurn } from "../turn/chat.ts";
import { QUEUE_ECHO_MS } from "../row/echo.ts";
import { Uses, type Figures, type Use } from "./use.ts";

interface Opened {
  at: number;
  until: number;
  messages: Map<string, Use>;
  last?: string;
  stop?: string;
}

export interface Closed extends Figures {
  at: number;
  until: number;
  ms: number;
  isStopped: boolean;
}

export interface WorkFold {
  offset: number;
  closed: Closed[];
  open?: Opened;
  settled?: { row: Closed; open: Opened };
  said?: { text: string; at: number };
  branch?: string;
  request?: TurnRequest & { branch?: string };
}

export interface TurnLeft {
  at: number;
  until: number;
  stop?: string;
  isSettled?: boolean;
}

interface Closing {
  isStopped: boolean;
  ms?: number;
}

const CHARS_PER_TOKEN = 4;
const FOLDS_KEPT = 32;

const folds = new Map<string, WorkFold>();

// A stopped message wrote only the figure its stream opened with, so what it had said by then stands in for it.
const closedOf = (open: Opened, { isStopped, ms = open.until - open.at }: Closing): Closed => {
  const { at, until, messages, last } = open;
  const cut = isStopped && last ? messages.get(last) : undefined;
  const extra = cut ? Math.max(0, Math.ceil(cut.chars / CHARS_PER_TOKEN) - cut.output) : 0;
  const total = Uses.total(messages);
  return {
    at,
    until,
    ms,
    isStopped,
    ...total,
    output: total.output + extra,
    usd: total.usd + extra * (cut?.perOutput ?? 0),
  };
};

const isFinished = (open: Opened): boolean => open.stop === "end_turn" || open.stop === "stop_sequence";

export const openRow = ({ open }: WorkFold): Closed | undefined =>
  open?.messages.size ? closedOf(open, { isStopped: !isFinished(open) }) : undefined;

const close = (fold: WorkFold, row?: Closed): void => {
  if (row) fold.closed.push(row);
  fold.open = undefined;
};

const begin = (fold: WorkFold, { text, at }: ConversationTurn): void => {
  const isEcho = fold.said?.text === text && at - fold.said.at < QUEUE_ECHO_MS;
  fold.said = { text, at };
  if (isEcho) return;
  close(fold, openRow(fold));
  fold.open = { at, until: at, messages: new Map() };
};

const end = (fold: WorkFold, { at, ms }: { at: number; ms?: number }): void => {
  if (fold.settled) {
    const { row } = fold.settled;
    row.ms = ms ?? row.ms;
    row.until = Math.max(row.until, at);
    fold.settled = undefined;
  } else if (fold.open) close(fold, closedOf(fold.open, { isStopped: false, ms }));
};

// An answer with no wake-up since the stop, only hook context, is a Stop guard's nudge and belongs to the settled turn.
const reopen = (fold: WorkFold): void => {
  if (!fold.settled) return;
  fold.closed.pop();
  fold.open = fold.settled.open;
  fold.settled = undefined;
};

const foldTurn = (fold: WorkFold, { turn, ms }: { turn: ConversationTurn; ms?: number }): void => {
  if (turn.role !== "assistant" && turn.kind !== "stop" && turn.kind !== "end") fold.settled = undefined;
  if (turn.role === "user" && !turn.queued && !turn.joined) return begin(fold, turn);
  const isNextMessage = turn.kind === "drop" || turn.role === "user";
  if (fold.open && !isNextMessage) fold.open.until = Math.max(fold.open.until, turn.at);
  if (turn.kind === "end") return end(fold, { at: turn.at, ms });
  const { open } = fold;
  if (!open) return;
  if (turn.kind === "stop" && isFinished(open)) {
    const row = closedOf(open, { isStopped: false });
    fold.settled = { row, open };
    close(fold, row);
  } else if (turn.kind === "note" && turn.text === "Interrupted") close(fold, closedOf(open, { isStopped: true }));
};

const foldUse = (fold: WorkFold, entry: Record<string, unknown>): void => {
  const said = Uses.of(entry);
  if (!said) return;
  const at = Date.parse(String(entry.timestamp));
  reopen(fold);
  const open: Opened = (fold.open ??= { at, until: at, messages: new Map() });
  Uses.add(open.messages, said);
  open.last = said.id;
  open.stop = said.stop ?? open.stop;
  open.until = Math.max(open.until, at);
};

const requestOf = ({ prNumber, prUrl }: Record<string, unknown>, branch?: string): WorkFold["request"] => {
  if (typeof prUrl !== "string" || typeof prNumber !== "number") return undefined;
  return { label: `${prUrl.includes("gitlab") ? "!" : "#"}${prNumber}`, url: prUrl, ...filled({ branch }) };
};

export const foldEntry = (fold: WorkFold, entry: Record<string, unknown>): void => {
  if (entry.isSidechain === true) return;
  if (typeof entry.gitBranch === "string" && entry.gitBranch)
    fold.branch = entry.gitBranch === "HEAD" ? undefined : entry.gitBranch;
  if (entry.type === "pr-link") {
    fold.request = requestOf(entry, fold.branch) ?? fold.request;
    return;
  }
  const ms = Json.number(entry.durationMs) || undefined;
  for (const turn of entryTurns(entry)) foldTurn(fold, { turn, ms });
  foldUse(fold, entry);
};

/** The turn a fold is in, or the last it closed. */
export const turnIn = ({ closed, open, settled }: WorkFold): Pick<Closed, "at" | "until"> | undefined =>
  open ?? settled?.row ?? closed.at(-1);

export const leftIn = ({ open, settled }: WorkFold): TurnLeft | undefined => {
  const { at, stop, until } = open ?? settled?.open ?? {};
  return at && until ? { at, until, ...filled({ stop, isSettled: !open }) } : undefined;
};

/** A fold that goes on in the turn another one left. */
export const foldFrom = (left?: TurnLeft): WorkFold => {
  const fold: WorkFold = { offset: 0, closed: [] };
  if (!left) return fold;
  const { at, isSettled, stop, until } = left;
  const open: Opened = { at, until, messages: new Map(), ...filled({ stop }) };
  if (!isSettled) return { ...fold, open };
  const row = closedOf(open, { isStopped: false });
  return { ...fold, closed: [row], settled: { open, row } };
};

export const foldOf = ({ path, size }: TranscriptRef): WorkFold => {
  const held = folds.get(path);
  const fold = held && held.offset <= size ? held : { offset: 0, closed: [] };
  const read = readRange({ path, from: fold.offset, to: size });
  if (read) {
    for (const line of splitLines(read.text)) {
      const entry = Json.recordOf(line);
      if (entry) foldEntry(fold, entry);
    }
    fold.offset = read.end;
  }
  folds.delete(path);
  folds.set(path, fold);
  for (const oldest of [...folds.keys()].slice(0, -FOLDS_KEPT)) folds.delete(oldest);
  return fold;
};
