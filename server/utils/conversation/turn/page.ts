import { Json } from "../../../../lib/json.ts";
import { conversationOf, QUEUE_ECHO_MS, type ConversationSlice, type ConversationTurn } from "./chat.ts";
import { entryTurns } from "../row/entry.ts";
import { readBack, transcriptIndex } from "../list/transcripts.ts";

const PAGE_EXCHANGES = 10;
const PROMPT_MARK = Buffer.from('"type":"user"');

export interface ConversationPage extends ConversationSlice {
  before?: number;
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
  const last = turns.findLast((turn) => isPrompt(turn) || turn.kind === "end" || turn.kind === "narration");
  if (last?.kind === "narration") last.kind = "answer";
  return turns;
};

// A page starts on a prompt so the rows it pairs stay together, and a prompt the whole read hides as an echo starts none.
export const pageOf = ({ key, before }: PageQuery): ConversationPage => {
  const ref = transcriptIndex().get(key);
  if (!ref) return { turns: [], offset: 0 };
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
  const cut = starts[PAGE_EXCHANGES - 1]?.at ?? 0;
  const { turns, offset } = conversationOf({ key, path: ref.path, since: cut, until: before });
  const page = { turns: before ? closed(turns) : turns, offset };
  return cut ? { ...page, before: cut } : page;
};
