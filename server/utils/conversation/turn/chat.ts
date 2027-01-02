import { Json } from "../../../../lib/json.ts";
import type { MessageAttachment } from "../../../../shared/types/conversation/turn/message.ts";
import type { PickedElement, ToolAim, ToolCall, ToolDiff } from "../../../../shared/types/conversation/tool.ts";
import type { Question } from "../../../../shared/types/question.ts";
import type { Fault } from "../../../../shared/types/conversation/stopped.ts";
import { createClosing, type Closing } from "../../../../shared/utils/conversation/closing.ts";
import { sizesOf, type CompactSizes } from "../compact/compaction.ts";
import { entryTurns } from "../row/entry.ts";
import { OwnReloads } from "../row/reload.ts";
import { ReadOn } from "../row/read-on.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { QUEUE_ECHO_MS } from "../row/echo.ts";

// Narration and answer share the provider's `text` block, told apart only by position.
export type TurnKind =
  | "thinking"
  | "narration"
  | "answer"
  | "message"
  | "acting"
  | "note"
  | "allowed"
  | "lead"
  | "summary"
  | "assigned"
  | "command"
  | "printed"
  | "shell-input"
  | "shell-output"
  | "shell-run"
  | "drop"
  | "fault"
  | "done"
  | "stop"
  | "end";

export type TurnVia = "terminal" | "channel" | "job";

export interface ShellDetail {
  id?: string;
  exit?: number;
  ms?: number;
  startedAt?: number;
}

export interface ConversationTurn {
  role: "user" | "assistant" | "system";
  text: string;
  at: number;
  id?: string;
  row?: string;
  kind?: TurnKind;
  tool?: string;
  act?: string;
  arg?: string;
  aims?: ToolAim[];
  call?: ToolCall;
  ask?: Question[];
  attached?: MessageAttachment[];
  ref?: string;
  bg?: true;
  queued?: true;
  joined?: true;
  isAfter?: true;
  out?: string;
  diff?: ToolDiff;
  failed?: true;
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
  path?: string;
  since?: number;
  until?: number;
}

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
  if (!path) return { turns: [], offset: 0 };
  const turnsOf = createTurnReader();
  const told: ConversationTurn[] = [];
  let offset = start;
  for (const { end, text } of ReadOn.rows({ path, from: start, to: until })) {
    const entry = Json.recordOf(text);
    if (entry) told.push(...turnsOf(entry));
    offset = end;
  }
  const turns = OwnReloads.without(key, told);
  settle(turns);
  return { turns, offset };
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
