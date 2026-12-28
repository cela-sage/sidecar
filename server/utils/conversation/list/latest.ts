import type { LatestMessage } from "../../../../shared/types/conversation/status.ts";
import type { MessageAttachment } from "../../../../shared/types/conversation/turn/message.ts";
import { MessagePieces } from "../../../../shared/utils/conversation/message/pieces.ts";
import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { InkRegistry } from "../../../../shared/utils/markdown/registry.ts";
import { Plain } from "../../../../shared/utils/plain.ts";
import { PressTold } from "../../../../shared/utils/press/told.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { conversationOf, type ConversationTurn } from "../turn/chat.ts";
import type { LivePlace, LiveTurned } from "../turn/live.ts";
import type { TranscriptRef } from "./transcripts.ts";

const WINDOWS = [64 * 1024, 1024 * 1024];
const LINE_CHARS = 140;

const SENT: Record<MessageAttachment["kind"], string> = {
  agent: "Sent an agent",
  colors: "Sent colors to pick from",
  command: "Sent a command to run",
  faces: "Sent faces to pick from",
  file: "Sent a file",
  link: "Sent a link",
  "project-color": "Sent colors to pick from",
  thread: "Sent a thread",
  ticket: "Sent a ticket",
};

interface Heard {
  latest?: LatestMessage;
  remark?: LatestMessage;
  isTold?: boolean;
}

interface Known {
  heard: Heard;
  size?: number;
}

const DRAWN = "Sent a drawing";
const MADE: Record<string, string> = {
  chart: "Sent a chart",
  progress: "Sent an update",
  stat: "Sent a number",
  status: "Sent an update",
  steps: "Sent an update",
};
const PART = /^::([\w-]+)/;
const QUESTION = /^::question.*\n([\s\S]*?)^::$/gm;
const CHOICE = /^- .*$/gm;

const known = new Map<string, Known>();

const isMessage = (turn: ConversationTurn): boolean =>
  turn.kind === "answer" || turn.kind === "message" || (turn.role === "user" && !turn.via && !turn.queued);

const wordlessOf = ([first, ...rest]: MessageAttachment[] = []): string => {
  if (!first) return "";
  return rest.length ? `Sent ${rest.length + 1} things` : SENT[first.kind];
};

const isPart = (text: string): boolean => {
  const [, name = ""] = PART.exec(text) ?? [];
  return name === "button" || !!InkRegistry.of(name)?.bubble;
};

const partOf = (text: string): string => {
  const [, name = ""] = PART.exec(text) ?? [];
  return MADE[name] ?? "Sent something to press";
};

const saidOf = (text: string): string => {
  const pieces = MessagePieces.of(text).map((piece) => piece.text);
  const words = pieces.filter((piece) => !isPart(piece)).join("\n\n");
  const [first] = pieces;
  if (!first) return "";
  if (!words) return partOf(first);
  return Plain.of(words.replace(QUESTION, (_, asked: string) => asked.replace(CHOICE, ""))) || Plain.of(words) || DRAWN;
};

const typedOf = (text: string): string => QuoteReactions.lineOf(PressTold.parse(text)?.said ?? text);

const lineOf = (turn: ConversationTurn): LatestMessage | undefined => {
  const said = turn.role === "user" ? typedOf(turn.text) : saidOf(turn.text);
  const text = said.slice(0, LINE_CHARS) || wordlessOf(turn.attached);
  return text ? { at: turn.at, by: turn.role === "user" ? "you" : "agent", text } : undefined;
};

const next = (was: Heard, turn: ConversationTurn): Heard => {
  if (turn.isAfter) return was;
  if (isMessage(turn)) return { latest: lineOf(turn) ?? was.latest, isTold: turn.kind === "message" };
  if (turn.kind === "acting") return { latest: was.latest };
  if (turn.kind === "narration" && !was.isTold && turn.text.trim() !== MessageTool.DONE)
    return { ...was, remark: lineOf(turn) };
  return was;
};

const heardIn = (turns: ConversationTurn[], from: Heard = {}): Heard => {
  let heard = from;
  for (const turn of turns) heard = next(heard, turn);
  return heard;
};

const newestOf = ({ latest, remark }: Heard): LatestMessage | undefined => remark ?? latest;

const hear = ({ path, turns }: LiveTurned): void => {
  const heard = heardIn(turns, known.get(path)?.heard);
  if (newestOf(heard)) known.set(path, { heard });
};

// Read back from the end, since a long turn writes megabytes of tool calls after the last thing anybody said.
const of = ({ key, path, size }: TranscriptRef): LatestMessage | undefined => {
  const held = known.get(path);
  if (held && (held.size ?? size) === size) return newestOf(held.heard);
  let heard: Heard = {};
  for (const bytes of WINDOWS) {
    if (newestOf(heard)) break;
    heard = heardIn(conversationOf({ key, path, since: size - bytes }).turns);
  }
  known.set(path, { heard, size });
  return newestOf(heard);
};

export const Latest = { forget: ({ path }: LivePlace): void => void known.delete(path), hear, of };
