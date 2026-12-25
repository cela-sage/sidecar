import { isObject } from "../../../../lib/text.ts";
import { Json } from "../../../../lib/json.ts";
import { BoardNote } from "../../../../shared/utils/board.ts";
import { ChannelNote } from "../../../../shared/utils/channel/note.ts";
import { ShellRow, type ShellPiece } from "../../../../shared/utils/shell.ts";
import { SignedRelay } from "../../../../shared/utils/conversation/relay.ts";
import { Faults } from "../../../../shared/utils/conversation/fault.ts";
import { OwnPage } from "../../artifact/own-page.ts";
import type { ConversationTurn, TurnVia } from "../turn/chat.ts";
import { ToolCalls } from "./calls.ts";
import { saidOf } from "./said.ts";
import { plain } from "../reach/marker.ts";
import { readOut } from "../reach/speaker.ts";

const atOf = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string" || !value) return undefined;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : undefined;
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
  const isNote = isAsUser(attachment.origin) && ChannelNote.isAnswerable(said.text);
  return spoke({
    text: said.text,
    at,
    id: Json.text(uuid),
    joined: true,
    via: isNote ? "channel" : viaOf(attachment),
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

// Claude Code asks an agent whose turn ends on a tool call to say it again, after a message too, as if the user had.
const isAskedAgain = (text: string): boolean => text.startsWith("[Your previous response had no visible output");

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

// The 28KB summary body stays on disk for `summaryOf`, and a tool result is read before `saidOf`, which would drop a result-only entry.
const readRow = (entry: Record<string, unknown>): ConversationTurn[] => {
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
    if (isContext(entry) || isBoardMark(entry, said.text) || isAskedAgain(said.text)) return [];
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
      ...(said.attached?.length ? { attached: said.attached } : {}),
      ...(model ? { model } : {}),
      ...(effort ? { effort } : {}),
    },
  ];
};

/** What a transcript row says, whether the file holds it or the mod just heard it. */
export const entryTurns = (entry: Record<string, unknown>): ConversationTurn[] => {
  const row = Json.text(entry.uuid);
  const turns = readRow(entry);
  return row ? turns.map((turn, nth) => ({ ...turn, row: nth ? `${row}.${nth}` : row })) : turns;
};
