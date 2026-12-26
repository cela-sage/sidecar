import type { LatestMessage } from "../../../../shared/types/conversation/status.ts";
import type { MessageAttachment } from "../../../../shared/types/conversation/turn/message.ts";
import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { Plain } from "../../../../shared/utils/plain.ts";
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
  /** Words that may still turn out to be a remark on the way to the next step. */
  remark?: LatestMessage;
  /** Nothing was done since the last message, so words after it only close the turn. */
  isTold?: boolean;
}

interface Known {
  heard: Heard;
  /** The size of the transcript it was read from, until the mod tells what comes after. */
  size?: number;
}

const QUESTION = /^::question.*\n([\s\S]*?)^::$/gm;
const CHOICE = /^- .*$/gm;

const known = new Map<string, Known>();

const isMessage = (turn: ConversationTurn): boolean =>
  turn.kind === "answer" || turn.kind === "message" || (turn.role === "user" && !turn.via && !turn.queued);

const wordlessOf = ([first, ...rest]: MessageAttachment[] = []): string => {
  if (!first) return "";
  return rest.length ? `Sent ${rest.length + 1} things` : SENT[first.kind];
};

// The answers of a question are buttons, so its line says only what comes before them.
const saidOf = (text: string): string =>
  Plain.of(text.replace(QUESTION, (_, asked: string) => asked.replace(CHOICE, ""))) || Plain.of(text);

const lineOf = (turn: ConversationTurn): LatestMessage | undefined => {
  const said = turn.role === "user" ? QuoteReactions.lineOf(turn.text) : saidOf(turn.text);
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

/** The newest message of a conversation, told by the mod and read from the transcript only for one it has told nothing of. */
export const Latest = { forget: ({ path }: LivePlace): void => void known.delete(path), hear, of };
