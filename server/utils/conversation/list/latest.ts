import type { LatestMessage } from "../../../../shared/types/conversation/status.ts";
import type { MessageAttachment } from "../../../../shared/types/conversation/turn/message.ts";
import { MessagePieces, type MessagePiece } from "../../../../shared/utils/conversation/message/pieces.ts";
import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { FileKind } from "../../../../shared/utils/file.ts";
import { Plain } from "../../../../shared/utils/plain.ts";
import { PressTold } from "../../../../shared/utils/press/told.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { clipWords } from "../../../../shared/utils/text.ts";
import { conversationOf, type ConversationTurn } from "../turn/chat.ts";
import type { LivePlace, LiveTurned } from "../turn/live.ts";
import { Faces } from "./avatar.ts";
import type { TranscriptRef } from "./transcripts.ts";

const WINDOWS = [64 * 1024, 1024 * 1024];
const LINE_CHARS = 140;
const KEPT = 6;

const SENT: Record<MessageAttachment["kind"], string> = {
  agent: "Sent an agent",
  code: "Sent some code",
  colors: "Sent colors to pick from",
  coming: "Sent what is coming up",
  command: "Sent a command to run",
  faces: "Sent faces to pick from",
  file: "Sent a file",
  link: "Sent a link",
  "project-color": "Sent colors to pick from",
  thread: "Sent a thread",
  ticket: "Sent a ticket",
};

/** The line that stands for it in a list, and the message it was cut from. */
export interface LatestSaid {
  line: LatestMessage;
  turn: ConversationTurn;
}

interface Heard {
  said: LatestSaid[];
  remark?: LatestSaid;
  isTold?: boolean;
}

interface Known {
  heard: Heard;
  size?: number;
}

const PRESSED = "Sent something to press";
const MADE: Record<string, string> = {
  agent: SENT.agent,
  audio: "Sent a sound",
  button: PRESSED,
  chart: "Sent a chart",
  choice: PRESSED,
  code: SENT.code,
  diff: "Sent a change",
  drawing: "Sent a drawing",
  field: PRESSED,
  image: "Sent a picture",
  progress: "Sent an update",
  slider: PRESSED,
  stat: "Sent a number",
  status: "Sent an update",
  steps: "Sent an update",
  switch: PRESSED,
  table: "Sent a table",
  ticket: SENT.ticket,
  video: "Sent a video",
  when: "Sent an update",
};
const PART = /^::([\w-]+)/;
const FENCE = /^(?:`{3,}|~{3,})(\w*)/;
const TABLE = /^\|/;
const DRAWN = new Set(["html", "mermaid", "svg"]);
const QUESTION = /^::question.*\n([\s\S]*?)^::$/gm;
const CHOICE = /^- .*(?:\n {2}.*)*$/gm;

const known = new Map<string, Known>();

const isMessage = (turn: ConversationTurn): boolean =>
  turn.kind === "answer" || turn.kind === "message" || (turn.role === "user" && !turn.via && !turn.queued);

const wordlessOf = ([first, ...rest]: MessageAttachment[] = []): string => {
  if (!first) return "";
  return rest.length ? `Sent ${rest.length + 1} things` : SENT[first.kind];
};

const nameOf = ({ kind, text }: MessagePiece): string => {
  if (kind === "media") return FileKind.of(text) ?? "";
  if (TABLE.test(text)) return "table";
  const [isFence, language = ""] = FENCE.exec(text) ?? [];
  if (!isFence) return PART.exec(text)?.[1] ?? "";
  if (DRAWN.has(language)) return "drawing";
  return language === "diff" ? "diff" : "code";
};

const wordsOf = (text: string): string =>
  Plain.of(text.replace(QUESTION, (_, asked: string) => asked.replace(CHOICE, ""))) || Plain.of(text);

const saidOf = (text: string): string => {
  const pieces = MessagePieces.of(text);
  const [first] = pieces;
  if (!first) return "";
  const isSaid = (piece: MessagePiece): boolean =>
    piece.kind === "words" || (piece.kind === "card" && nameOf(piece) !== "button");
  const words = pieces.filter(isSaid).map((piece) => piece.text);
  return words.length ? wordsOf(words.join("\n\n")) : (MADE[nameOf(first)] ?? wordsOf(first.text));
};

const typedOf = (text: string): string => QuoteReactions.lineOf(PressTold.parse(text)?.said ?? text);

/** What an agent texted, in the one line that stands for it in a list. */
const sentOf = ({ attached, text }: Pick<ConversationTurn, "attached" | "text">): string =>
  clipWords(Faces.named(saidOf(text)), LINE_CHARS) || wordlessOf(attached);

const lineOf = (turn: ConversationTurn): LatestSaid | undefined => {
  const text = turn.role === "user" ? clipWords(Faces.named(typedOf(turn.text)), LINE_CHARS) : sentOf(turn);
  return text ? { line: { at: turn.at, by: turn.role === "user" ? "you" : "agent", text }, turn } : undefined;
};

// A message Sidecar sent back never reached the user, so the one before it stays the newest.
const withoutSentBack = (said: LatestSaid[], { failed, kind, ref }: ConversationTurn): LatestSaid[] =>
  kind === "done" && failed && ref ? said.filter(({ turn }) => turn.kind !== "message" || turn.ref !== ref) : said;

const next = (was: Heard, turn: ConversationTurn): Heard => {
  if (turn.isAfter) return was;
  if (isMessage(turn)) {
    const line = lineOf(turn);
    return { said: [...was.said, ...(line ? [line] : [])].slice(-KEPT), isTold: turn.kind === "message" };
  }
  if (turn.kind === "acting") return { said: was.said };
  if (turn.kind === "narration" && !was.isTold && turn.text.trim() !== MessageTool.DONE)
    return { ...was, remark: lineOf(turn) };
  return { ...was, said: withoutSentBack(was.said, turn) };
};

const heardIn = (turns: ConversationTurn[], from: Heard = { said: [] }): Heard => {
  let heard = from;
  for (const turn of turns) heard = next(heard, turn);
  return heard;
};

const newestOf = ({ remark, said }: Heard): LatestSaid | undefined => remark ?? said.at(-1);

const hear = ({ path, turns }: LiveTurned): void => {
  const heard = heardIn(turns, known.get(path)?.heard);
  if (newestOf(heard)) known.set(path, { heard });
};

// Read back from the end, since a long turn writes megabytes of tool calls after the last thing anybody said.
const saidIn = ({ key, path, size }: TranscriptRef): LatestSaid | undefined => {
  const held = known.get(path);
  if (held && (held.size ?? size) === size) return newestOf(held.heard);
  let heard: Heard = { said: [] };
  for (const bytes of WINDOWS) {
    if (newestOf(heard)) break;
    heard = heardIn(conversationOf({ key, path, since: size - bytes }).turns);
  }
  known.set(path, { heard, size });
  return newestOf(heard);
};

const of = (ref: TranscriptRef): LatestMessage | undefined => saidIn(ref)?.line;

export const Latest = {
  forget: ({ path }: LivePlace): void => void known.delete(path),
  hear,
  isMessage,
  of,
  saidIn,
  sentOf,
};
