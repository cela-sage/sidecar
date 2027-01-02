import { omit } from "es-toolkit";
import { Json } from "../../../../lib/json.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { createClosing } from "../../../../shared/utils/conversation/closing.ts";
import { conversationOf, settle, type ConversationTurn } from "./chat.ts";
import { QUEUE_ECHO_MS } from "../row/echo.ts";
import { entryTurns } from "../row/entry.ts";
import { LiveTurns } from "./live.ts";
import { AssignmentBook } from "../assignment/book.ts";
import { Faces } from "../list/avatar.ts";
import { Moves } from "../list/move.ts";
import { readBack, rowAt, transcriptOf } from "../list/transcripts.ts";
import { Scripted } from "../row/scripted.ts";

const PAGE_EXCHANGES = 10;
const PROMPT_MARK = Buffer.from('"type":"user"');

export interface PagePlace {
  key: string;
  at: number;
}

export interface ConversationPage {
  before?: PagePlace;
  cursor: string;
  turns: ConversationTurn[];
}

export interface PageQuery {
  key: string;
  before?: number;
}

interface Prompt {
  at: number;
  text: string;
  said: number;
}

const isPrompt = ({ role, queued, joined }: ConversationTurn): boolean => role === "user" && !queued && !joined;

const promptOf = (line: Buffer, at: number): Prompt | undefined => {
  const entry = Json.recordOf(line.toString("utf8"));
  const turn = entry && entryTurns(entry).find(isPrompt);
  return turn && { at, text: turn.text, said: turn.at };
};

// The prompt the page stops before ends the turn it closes, which the read itself cannot see, so its last narration is the answer.
const closed = (turns: ConversationTurn[]): ConversationTurn[] => {
  const closing = createClosing<ConversationTurn>();
  settle(turns, closing);
  const last = closing.take();
  if (last) last.kind = "answer";
  return turns;
};

// An earlier job's messages stay to be read, and going back to one would rewind the job the agent has now.
const readOnly = (key: string, turns: ConversationTurn[]): ConversationTurn[] =>
  Moves.latest(key) === key ? turns : turns.map((turn) => (turn.role === "user" ? omit(turn, ["id"]) : turn));

const opened = (key: string, turns: ConversationTurn[]): Pick<ConversationPage, "before" | "turns"> => {
  const job = AssignmentBook.of(key);
  if (!job) return { turns };
  const giver = job.by === "YOU" ? "You" : Faces.nameOf(job.by);
  const line: ConversationTurn = {
    role: "system",
    kind: "assigned",
    text: `${giver} gave ${Faces.nameOf(key)} a new job`,
    at: Math.min(Date.parse(job.at), turns[0]?.at ?? Infinity),
  };
  const last = transcriptOf(job.from);
  return { turns: [line, ...turns], ...(last ? { before: { key: job.from, at: last.size } } : {}) };
};

export const pageOf = ({ key, before }: PageQuery): ConversationPage => {
  const ref = transcriptOf(key);
  const cursor = LiveTurns.cursor();
  if (!ref) return { ...opened(key, Scripted.into(LiveTurns.unsaved(key, []), { key })), cursor };
  let starts: Prompt[] = [];
  readBack({
    path: ref.path,
    from: 0,
    to: before ?? ref.size,
    mark: PROMPT_MARK,
    visit: (line, at) => {
      const prompt = promptOf(line, at);
      if (!prompt) return false;
      starts = starts.filter((one) => one.text !== prompt.text || one.said - prompt.said >= QUEUE_ECHO_MS);
      starts.push(prompt);
      return starts.length > PAGE_EXCHANGES;
    },
  });
  const { at: cut = 0, said: from } = starts[PAGE_EXCHANGES - 1] ?? {};
  const { turns } = conversationOf({ key, path: ref.path, since: cut, until: before });
  const told = before ? closed(turns) : [...turns, ...LiveTurns.unsaved(key, turns)];
  const until = before ? Json.at(rowAt(ref.path, before)?.timestamp) : undefined;
  const said = readOnly(key, Scripted.into(told, { key, ...filled({ from, until }) }));
  return { cursor, ...(cut ? { turns: said, before: { key, at: cut } } : opened(key, said)) };
};
