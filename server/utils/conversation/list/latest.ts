import type { LatestMessage } from "../../../../shared/types/conversation/status.ts";
import { Plain } from "../../../../shared/utils/plain.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { conversationOf, type ConversationTurn } from "../turn/chat.ts";
import type { LivePlace, LiveTurned } from "../turn/live.ts";
import type { TranscriptRef } from "./transcripts.ts";

const WINDOWS = [64 * 1024, 1024 * 1024];
const LINE_CHARS = 140;

interface Known {
  latest?: LatestMessage;
  /** The size of the transcript it was read from, until the mod tells what comes after. */
  size?: number;
}

const known = new Map<string, Known>();

const isMessage = (turn: ConversationTurn): boolean =>
  turn.kind === "answer" || turn.kind === "narration" || (turn.role === "user" && !turn.via && !turn.queued);

const lineOf = (turn: ConversationTurn): LatestMessage | undefined => {
  const said = turn.role === "user" ? QuoteReactions.lineOf(turn.text) : Plain.of(turn.text);
  const text = said.slice(0, LINE_CHARS);
  return text ? { at: turn.at, by: turn.role === "user" ? "you" : "agent", text } : undefined;
};

const newestOf = (turns: ConversationTurn[]): LatestMessage | undefined => {
  const last = turns.findLast((turn) => isMessage(turn) && !!turn.text.trim());
  return last && lineOf(last);
};

const hear = ({ path, turns }: LiveTurned): void => {
  const latest = newestOf(turns) ?? known.get(path)?.latest;
  if (latest) known.set(path, { latest });
};

// Read back from the end, since a long turn writes megabytes of tool calls after the last thing anybody said.
const of = ({ key, path, size }: TranscriptRef): LatestMessage | undefined => {
  const held = known.get(path);
  if (held && (held.size ?? size) === size) return held.latest;
  let latest: LatestMessage | undefined;
  for (const bytes of WINDOWS) latest ??= newestOf(conversationOf({ key, path, since: size - bytes }).turns);
  known.set(path, { size, ...(latest ? { latest } : {}) });
  return latest;
};

/** The newest message of a conversation, told by the mod and read from the transcript only for one it has told nothing of. */
export const Latest = { forget: ({ path }: LivePlace): void => void known.delete(path), hear, of };
