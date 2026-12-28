import type { LatestMessage } from "../../../../shared/types/conversation/status.ts";
import type { MessageAttachment } from "../../../../shared/types/conversation/turn/message.ts";
import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { Plain } from "../../../../shared/utils/plain.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { conversationOf, type ConversationTurn } from "../turn/chat.ts";
import type { LivePlace, LiveTurned } from "../turn/live.ts";
import { QuietTurns } from "../turn/quiet.ts";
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
  isAside?: boolean;
}

interface Known {
  heard: Heard;
  size?: number;
  isUnread?: boolean;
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

const saidOf = (text: string): string =>
  Plain.of(text.replace(QUESTION, (_, asked: string) => asked.replace(CHOICE, ""))) || Plain.of(text);

const lineOf = (turn: ConversationTurn): LatestMessage | undefined => {
  const said = turn.role === "user" ? QuoteReactions.lineOf(turn.text) : saidOf(turn.text);
  const text = said.slice(0, LINE_CHARS) || wordlessOf(turn.attached);
  return text ? { at: turn.at, by: turn.role === "user" ? "you" : "agent", text } : undefined;
};

const newestOf = ({ latest, remark }: Heard): LatestMessage | undefined => remark ?? latest;

// What an agent writes in a turn another agent started stays folded in the chat, so it is no latest message either.
const next = (was: Heard, turn: ConversationTurn): Heard => {
  if (turn.isAfter) return was;
  const opening = QuietTurns.openingOf(turn);
  if (opening === "aside") return { latest: newestOf(was), isAside: true };
  if (was.isAside && turn.role === "assistant" && turn.kind !== "message") return was;
  const aside = was.isAside && !opening ? { isAside: true } : {};
  if (isMessage(turn)) return { latest: lineOf(turn) ?? was.latest, isTold: turn.kind === "message", ...aside };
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

const hear = ({ path, turns }: LiveTurned): void => {
  const { heard: was, isUnread = !was } = known.get(path) ?? {};
  const heard = heardIn(turns, was);
  known.set(path, { heard, isUnread: isUnread && !newestOf(heard) });
};

// Read back from the end, since a long turn writes megabytes of tool calls after the last thing anybody said.
const of = ({ key, path, size }: TranscriptRef): LatestMessage | undefined => {
  const held = known.get(path);
  if (held && !held.isUnread && (held.size ?? size) === size) return newestOf(held.heard);
  let heard: Heard = {};
  for (const bytes of WINDOWS) {
    if (newestOf(heard)) break;
    heard = heardIn(conversationOf({ key, path, since: size - bytes }).turns, { isAside: size > bytes });
  }
  known.set(path, { heard, size });
  return newestOf(heard);
};

export const Latest = { forget: ({ path }: LivePlace): void => void known.delete(path), hear, of };
