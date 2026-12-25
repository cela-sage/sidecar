import { splitLines } from "../../../../lib/text.ts";
import { Json } from "../../../../lib/json.ts";
import type { MessageAttachment } from "../../../../shared/types/conversation/turn/message.ts";
import type { PickedElement, ToolCall, ToolDiff } from "../../../../shared/types/conversation/tool.ts";
import type { Question } from "../../../../shared/types/question.ts";
import type { Fault } from "../../../../shared/types/conversation/stopped.ts";
import type { ShellSaved } from "../../../../shared/utils/shell.ts";
import { createClosing, type Closing } from "../../../../shared/utils/conversation/closing.ts";
import { sizesOf, type CompactSizes } from "./compaction.ts";
import { entryTurns } from "../row/entry.ts";
import { OwnReloads } from "../row/reload.ts";
import { readRange, transcriptOf } from "../list/transcripts.ts";

// Narration and answer share the provider's `text` block, told apart only by position.
export type TurnKind =
  | "thinking"
  | "narration"
  | "answer"
  | "message"
  | "acting"
  | "note"
  | "lead"
  | "summary"
  | "command"
  | "printed"
  | "shell-input"
  | "shell-ran"
  | "shell-output"
  | "drop"
  | "fault"
  | "done"
  | "stop"
  | "end";

export type TurnVia = "terminal" | "channel";

export interface ShellDetail {
  stderr?: string;
  exit?: number;
  saved?: ShellSaved;
  ms?: number;
  isQuiet?: boolean;
  startedAt?: number;
}

export interface ConversationTurn {
  role: "user" | "assistant" | "system";
  text: string;
  at: number;
  /** The transcript record a message of his was written as, which is what a rewind names. */
  id?: string;
  /** The transcript row it stands in and its place there, the same whether it was heard live or read. */
  row?: string;
  kind?: TurnKind;
  tool?: string;
  arg?: string;
  call?: ToolCall;
  /** AskUserQuestion only, so the chat can offer the options instead of an opaque tool row. */
  ask?: Question[];
  /** What a message the agent sent carries with its words. */
  attached?: MessageAttachment[];
  /** The provider's tool_use id, so a result pairs back to its call. */
  ref?: string;
  /** Started with run_in_background, so it is long-running by construction. */
  bg?: true;
  /** Typed but not yet delivered, so the turn it belongs to has not started. */
  queued?: true;
  /** Delivered into a turn already running, so the one in flight is not over. */
  joined?: true;
  /** Done once the turn had its answer. */
  isAfter?: true;
  out?: string;
  diff?: ToolDiff;
  failed?: true;
  /** `terminal` typed at the session's own prompt, `channel` a channel's note; a message typed in Sidecar carries none. */
  via?: TurnVia;
  picked?: PickedElement[];
  model?: string;
  effort?: string;
  mode?: string;
  sizes?: CompactSizes;
  shell?: ShellDetail;
  fault?: Fault;
}

export interface ConversationSlice {
  turns: ConversationTurn[];
  offset: number;
}

export interface ConversationQuery {
  key: string;
  /** The transcript a caller already found, which spares a read of every transcript on disk. */
  path?: string;
  since?: number;
  until?: number;
}

export const QUEUE_ECHO_MS = 60_000;

export type TurnReader = (entry: Record<string, unknown>) => ConversationTurn[];

// A delivered message is written twice and only an unqueued copy hides its echo, while a compaction's sizes sit one row above its summary.
export const createTurnReader = (): TurnReader => {
  const echo = new Map<string, number>();
  const toolByRef = new Map<string, string>();
  let compacted: CompactSizes | undefined;
  return (entry) => {
    compacted = sizesOf(entry) ?? compacted;
    return entryTurns(entry).filter((turn) => {
      if (turn.kind === "summary" && compacted) {
        turn.sizes = compacted;
        compacted = undefined;
      }
      if (turn.role === "user" && !turn.queued) {
        const said = echo.get(turn.text);
        if (said && turn.at - said < QUEUE_ECHO_MS) return false;
        echo.set(turn.text, turn.at);
      }
      if (turn.kind === "acting" && turn.ref && turn.tool) toolByRef.set(turn.ref, turn.tool);
      else if (turn.kind === "done" && turn.ref) turn.tool = toolByRef.get(turn.ref);
      return true;
    });
  };
};

export const conversationOf = ({
  key,
  path = transcriptOf(key)?.path,
  since = 0,
  until = Number.POSITIVE_INFINITY,
}: ConversationQuery): ConversationSlice => {
  const start = Math.max(0, since);
  const read = path ? readRange({ path, from: start, to: until }) : undefined;
  if (!read) return { turns: [], offset: path ? start : 0 };
  const turnsOf = createTurnReader();
  const told = splitLines(read.text).flatMap((line) => {
    const entry = Json.recordOf(line);
    return entry ? turnsOf(entry) : [];
  });
  const turns = OwnReloads.without(key, told);
  settle(turns);
  return { turns, offset: read.end };
};

const isOver = ({ role, kind, queued, joined }: ConversationTurn): boolean =>
  kind === "end" || (role === "user" && !queued && !joined);

// Nothing marks an answer at the time it is written; it is the last thing said before the turn stops or the user speaks.
export const settle = (
  turns: ConversationTurn[],
  closing: Closing<ConversationTurn> = createClosing<ConversationTurn>(),
): void => {
  for (const turn of turns) {
    const answer = isOver(turn) ? closing.take(turn) : closing.hear(turn);
    if (answer) answer.kind = "answer";
  }
};
