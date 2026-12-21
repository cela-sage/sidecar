import { isObject, splitLines } from "../../../../lib/text.ts";
import { Json } from "../../../../lib/json.ts";
import type { PickedElement, ToolCall, ToolDiff } from "../../../../shared/types/conversation/tool.ts";
import type { Question, QuestionOption } from "../../../../shared/types/question.ts";
import type { Fault } from "../../../../shared/types/conversation/stopped.ts";
import { BoardNote } from "../../../../shared/utils/board.ts";
import { ChannelNote } from "../../../../shared/utils/channel.ts";
import { ShellRow, type ShellPiece, type ShellSaved } from "../../../../shared/utils/shell.ts";
import { SignedRelay } from "../../../../shared/utils/conversation/relay.ts";
import { Faults } from "../../../../shared/utils/conversation/fault.ts";
import { OwnPage } from "../../artifact/own-page.ts";
import { ToolCalls } from "./calls.ts";
import { plain } from "../reach/marker.ts";
import { readOut } from "../reach/speaker.ts";
import { sizesOf, type CompactSizes } from "./compaction.ts";
import { readRange, transcriptIndex, type TranscriptGrowth } from "../list/transcripts.ts";

// Narration and answer share the provider's `text` block, told apart only by position.
export type TurnKind =
  | "thinking"
  | "narration"
  | "answer"
  | "acting"
  | "note"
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
  kind?: TurnKind;
  tool?: string;
  arg?: string;
  call?: ToolCall;
  /** AskUserQuestion only, so the chat can offer the options instead of an opaque tool row. */
  ask?: Question[];
  /** The provider's tool_use id, so a result pairs back to its call. */
  ref?: string;
  /** Started with run_in_background, so it is long-running by construction. */
  bg?: true;
  /** Typed but not yet delivered, so the turn it belongs to has not started. */
  queued?: boolean;
  /** Delivered into a turn already running, so the one in flight is not over. */
  joined?: true;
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

export type ConversationGrowth = TranscriptGrowth & ConversationSlice;

export interface ConversationQuery {
  key: string;
  /** The transcript a caller already found, which spares a read of every transcript on disk. */
  path?: string;
  since?: number;
  until?: number;
}

export const QUEUE_ECHO_MS = 60_000;

// A delivered message is written twice and only an unqueued copy hides its echo, while a compaction's sizes sit one row above its summary.
export const conversationOf = ({
  key,
  path = transcriptIndex().get(key)?.path,
  since = 0,
  until = Number.POSITIVE_INFINITY,
}: ConversationQuery): ConversationSlice => {
  const start = Math.max(0, since);
  const read = path ? readRange({ path, from: start, to: until }) : undefined;
  if (!read) return { turns: [], offset: path ? start : 0 };
  const turns: ConversationTurn[] = [];
  const echo = new Map<string, number>();
  const toolByRef = new Map<string, string>();
  let compacted: CompactSizes | undefined;
  for (const line of splitLines(read.text)) {
    compacted = sizesOf(line) ?? compacted;
    for (const turn of turnOf(line)) {
      if (turn.kind === "summary" && compacted) {
        turn.sizes = compacted;
        compacted = undefined;
      }
      if (turn.role === "user" && !turn.queued) {
        const said = echo.get(turn.text);
        if (said && turn.at - said < QUEUE_ECHO_MS) continue;
        echo.set(turn.text, turn.at);
      }
      if (turn.kind === "acting" && turn.ref && turn.tool) toolByRef.set(turn.ref, turn.tool);
      else if (turn.kind === "done" && turn.ref) turn.tool = toolByRef.get(turn.ref);
      turns.push(turn);
    }
  }
  settle(turns);
  return { turns, offset: read.end };
};

// A mid-turn message shows only here, as its model copy hides in a tool_result, and a remove ends the queued copy whether cancelled or sent.
const queuedOf = (entry: Record<string, unknown>): ConversationTurn[] => {
  const at = atOf(entry.timestamp);
  if (!at) return [];
  const { content } = entry;
  const said = typeof content === "string" ? content : "";
  if (entry.operation === "enqueue") return said.trim() ? spoke({ text: said, at, queued: true }) : [];
  if (entry.operation === "remove") return [{ role: "system", kind: "drop", text: plain(said), at }];
  if (entry.operation === "dequeue" || entry.operation === "popAll") {
    return [{ role: "system", kind: "drop", text: "", at }];
  }
  return [];
};

interface Spoken {
  text: string;
  at: number;
  id?: string;
  queued?: boolean;
  joined?: boolean;
  via?: TurnVia;
  isHis?: boolean;
}

const shellTurn = (row: ShellPiece, at: number): ConversationTurn => {
  if (row.kind === "input") return { role: "system", text: row.command, at, kind: "shell-input" };
  const { stdout, stderr, exit, saved } = row;
  return { role: "system", text: stdout, at, kind: "shell-output", shell: { stderr, exit, saved } };
};

// One entry can hold a withdrawn ask, an interruption and a live ask, and all three keep their order.
const spoke = ({ text, at, id, queued = false, joined = false, via, isHis = false }: Spoken): ConversationTurn[] => {
  return readOut(text).map((piece): ConversationTurn => {
    if (piece.kind === "note")
      return { role: "system", text: piece.label, at, kind: "note", ...(piece.out ? { out: piece.out } : {}) };
    if (piece.kind === "command") return { role: "system", text: piece.line, at, kind: "command" };
    if (piece.kind === "printed") return { role: "system", text: piece.text, at, kind: "printed" };
    if (piece.kind === "shell") return shellTurn(piece.row, at);
    const said = plain(piece.text);
    const heard = !isHis && SignedRelay.parse(said) ? "channel" : via;
    return {
      role: "user",
      text: said,
      at,
      ...(id ? { id } : {}),
      ...(queued ? { queued: true as const } : {}),
      ...(joined ? { joined: true as const } : {}),
      ...(heard ? { via: heard } : {}),
      ...(piece.picked ? { picked: piece.picked } : {}),
    };
  });
};

// A message that reaches a running turn is recorded as this attachment alone, stamped with when it arrived and with no user row.
const joinedOf = ({ attachment, timestamp, uuid }: Record<string, unknown>): ConversationTurn[] => {
  const at = atOf(timestamp);
  if (!at || !isObject(attachment)) return [];
  const isPrompt = attachment.type === "queued_command" && attachment.commandMode === "prompt";
  const said = isPrompt ? saidOf(attachment.prompt) : undefined;
  if (!said) return [];
  return spoke({
    text: said.text,
    at,
    id: Json.text(uuid),
    joined: true,
    via: viaOf(attachment),
    isHis: isHisRow(attachment),
  });
};

// Claude Code writes a row the mod appends as a held plugin note, and the copy sent beside the next request repeats it.
const heldOf = ({ attachment, timestamp }: Record<string, unknown>): ConversationTurn[] => {
  const at = atOf(timestamp);
  if (!at || !isObject(attachment) || attachment.type !== "plugin_note" || attachment.plugin !== "sidecar") return [];
  const held = Array.isArray(attachment.heldContent) ? attachment.heldContent : [];
  return held
    .flatMap((text) => (typeof text === "string" ? spoke({ text, at }) : []))
    .filter((turn) => turn.kind === "shell-input" || turn.kind === "shell-output");
};

const ranIn = (content: unknown, at: number): ConversationTurn[] => {
  if (typeof content !== "string") return [];
  const ran = ShellRow.ranOf(content);
  if (ran) {
    const { id, ...shell } = ran;
    return [{ role: "system", text: id, at, kind: "shell-ran", shell }];
  }
  return spoke({ text: content, at }).filter((turn) => turn.kind === "command" || turn.kind === "printed");
};

// A skill's expansion rides with its turn, or with the tool call that loaded it, and is for the model alone.
const isContext = (entry: Record<string, unknown>): boolean =>
  entry.isMeta === true && (entry.turnCompanion === true || !!entry.sourceToolUseID);

// A mark is on the board already, and a row here would read as your words and split the turn it landed in.
const isBoardMark = (entry: Record<string, unknown>, text: string): boolean =>
  entry.isMeta === true && BoardNote.isNote(text) && Json.record(entry.origin)?.kind === "plugin";

const isAsUser = (origin: unknown): boolean => {
  const from = Json.record(origin);
  return from?.kind === "plugin" && from.name === "sidecar" && from.asUser === true;
};

// A widget's prompt sends an agent's text as the user's, so a signed head never makes their words a channel's.
const isHisRow = ({ origin }: Record<string, unknown>): boolean =>
  isAsUser(origin) || Json.record(origin)?.plugin === OwnPage.ORIGIN;

// The mod keeps a channel note the user wrote as two blocks, its words then its hints, a row nothing they type becomes.
const noteOf = ({ origin, message }: Record<string, unknown>): string | undefined => {
  const content = Json.record(message)?.content;
  if (!isAsUser(origin) || !Array.isArray(content) || content.length !== 2) return undefined;
  const [words, hints] = content.map((block) => Json.record(block)?.text);
  if (typeof words !== "string" || typeof hints !== "string") return undefined;
  const text = `${words}\n\n${hints}`;
  return ChannelNote.blocksOf(text)?.[0] === words ? text : undefined;
};

const viaOf = ({ origin }: Record<string, unknown>): TurnVia | undefined => {
  if (!isObject(origin)) return undefined;
  if ("kind" in origin && origin.kind === "human") return "terminal";
  if ("plugin" in origin && origin.plugin === OwnPage.ORIGIN) return undefined;
  if ("kind" in origin && origin.kind === "peer") return "channel";
  return "plugin" in origin && ChannelNote.isNote(origin.plugin) ? "channel" : undefined;
};

// A turn the harness wrote itself, such as an API error, names no real model.
const modelOf = (message: Record<string, unknown>): string | undefined =>
  typeof message.model === "string" && message.model.startsWith("claude-") ? message.model : undefined;

const effortOf = ({ effort }: Record<string, unknown>): string | undefined =>
  typeof effort === "string" && effort ? effort : undefined;

const modeOf = ({ permissionMode }: Record<string, unknown>): string | undefined =>
  typeof permissionMode === "string" && permissionMode ? permissionMode : undefined;

const inMode =
  (mode?: string) =>
  (turn: ConversationTurn): ConversationTurn =>
    mode ? { ...turn, mode } : turn;

const turnOf = (line: string): ConversationTurn[] => {
  const entry = Json.recordOf(line);
  return entry ? entryTurns(entry) : [];
};

// The 28KB summary body stays on disk for `summaryOf`, and a tool result is read before `saidOf`, which would drop a result-only entry.
export const entryTurns = (entry: Record<string, unknown>): ConversationTurn[] => {
  if (entry.type === "queue-operation") return queuedOf(entry);
  if (entry.type === "attachment") return [...joinedOf(entry), ...heldOf(entry)];
  if (entry.isSidechain) return [];
  const at = atOf(entry.timestamp);
  if (!at) return [];
  if (entry.type === "system") {
    if (entry.subtype === "turn_duration") return [{ role: "system", text: "", at, kind: "end" }];
    if (entry.subtype === "stop_hook_summary") return [{ role: "system", text: "", at, kind: "stop" }];
    return ranIn(entry.content, at);
  }
  if (entry.type !== "user" && entry.type !== "assistant") return [];
  if (entry.isCompactSummary) return [{ role: "system", text: "Compacted", at, kind: "summary" }];
  const message = entry.message;
  if (!isObject(message)) return [];
  const content = message.content;
  if (entry.type === "user") {
    const result = ToolCalls.resultOf(entry.toolUseResult, content);
    if (result) return [inMode(modeOf(entry))({ role: "system", text: "", at, kind: "done", ...result })];
  }
  const said = saidOf(content);
  if (!said) return [];
  if (entry.type === "user") {
    if (isContext(entry) || isBoardMark(entry, said.text)) return [];
    const note = noteOf(entry);
    return spoke({
      text: note ?? said.text,
      at,
      id: Json.text(entry.parentUuid) ? Json.text(entry.uuid) : undefined,
      via: note ? "channel" : viaOf(entry),
      isHis: isHisRow(entry),
    }).map(inMode(modeOf(entry)));
  }
  if (entry.isApiErrorMessage === true) {
    return [{ role: "assistant", text: said.text, at, kind: "fault", fault: Faults.faultOf(entry, said.text) }];
  }
  const model = modelOf(message);
  const effort = effortOf(entry);
  const id = Json.text(entry.uuid);
  return [
    {
      role: "assistant",
      text: said.text,
      at,
      ...(id ? { id } : {}),
      kind: said.kind,
      tool: said.tool,
      arg: said.arg,
      call: said.call,
      ref: said.ref,
      bg: said.bg,
      ask: said.ask,
      ...(model ? { model } : {}),
      ...(effort ? { effort } : {}),
    },
  ];
};

interface Said {
  text: string;
  kind: TurnKind;
  tool?: string;
  arg?: string;
  call?: ToolCall;
  ref?: string;
  bg?: true;
  ask?: Question[];
}

const optionsOf = (raw: unknown): QuestionOption[] => {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((one) => {
    const rec = Json.record(one);
    if (typeof rec?.label !== "string" || !rec.label) return [];
    return [{ label: rec.label, description: typeof rec.description === "string" ? rec.description : undefined }];
  });
};

const asksOf = (input: unknown): Question[] | undefined => {
  const questions = Json.record(input)?.questions;
  if (!Array.isArray(questions)) return undefined;
  const out = questions.flatMap((one) => {
    const rec = Json.record(one);
    if (typeof rec?.question !== "string" || !rec.question) return [];
    return [
      {
        question: rec.question,
        header: typeof rec.header === "string" ? rec.header : undefined,
        multi: rec.multiSelect === true ? (true as const) : undefined,
        options: optionsOf(rec.options),
      },
    ];
  });
  return out.length ? out : undefined;
};

// An assistant turn carries one block type at a time, so the first kind present decides the turn.
const saidOf = (content: unknown): Said | undefined => {
  if (typeof content === "string") return content.trim() ? { text: content, kind: "narration" } : undefined;
  if (!Array.isArray(content)) return undefined;
  const spoken: string[] = [];
  const thought: string[] = [];
  let tool: string | undefined;
  let arg: string | undefined;
  let call: ToolCall | undefined;
  let ref: string | undefined;
  let bg: true | undefined;
  let ask: Question[] | undefined;
  for (const part of content) {
    const rec = Json.record(part);
    if (!rec) continue;
    if (rec.type === "text" && typeof rec.text === "string") spoken.push(rec.text);
    else if (rec.type === "thinking" && typeof rec.thinking === "string") thought.push(rec.thinking);
    else if (rec.type === "tool_use" && typeof rec.name === "string" && !tool) {
      tool = rec.name;
      arg = ToolCalls.argOf(rec.name, rec.input);
      call = ToolCalls.callOf(rec.name, rec.input);
      ask = rec.name === "AskUserQuestion" ? asksOf(rec.input) : undefined;
      ref = typeof rec.id === "string" ? rec.id : undefined;
      bg = Json.record(rec.input)?.run_in_background === true ? true : undefined;
    }
  }
  const say = spoken.join("");
  if (say.trim()) return { text: say, kind: "narration" };
  const think = thought.join("");
  if (think.trim()) return { text: think, kind: "thinking" };
  return tool ? { text: tool, kind: "acting", tool, arg, call, ref, bg, ask } : undefined;
};

// Nothing marks an answer at the time it is written; it is the last thing said before the turn ends or the user speaks.
const settle = (turns: ConversationTurn[]): void => {
  let latest: ConversationTurn | undefined;
  for (const turn of turns) {
    if ((turn.role === "user" && !turn.queued && !turn.joined) || turn.kind === "end") {
      if (latest) latest.kind = "answer";
      latest = undefined;
    } else if (turn.kind === "narration") {
      latest = turn;
    }
  }
};

const atOf = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string" || !value) return undefined;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : undefined;
};
