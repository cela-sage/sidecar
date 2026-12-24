import type { LatestMessage } from "../../../../shared/types/conversation/status.ts";
import { Plain } from "../../../../shared/utils/plain.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { conversationOf, type ConversationTurn } from "../turn/chat.ts";
import type { TranscriptRef } from "./transcripts.ts";

const WINDOWS = [64 * 1024, 1024 * 1024];
const LINE_CHARS = 140;

interface Heard {
  latest?: LatestMessage;
  size: number;
}

const heard = new Map<string, Heard>();

const isMessage = (turn: ConversationTurn): boolean =>
  turn.kind === "answer" || turn.kind === "narration" || (turn.role === "user" && !turn.via && !turn.queued);

const lineOf = (turn: ConversationTurn): LatestMessage | undefined => {
  const said = turn.role === "user" ? QuoteReactions.lineOf(turn.text) : Plain.of(turn.text);
  const text = said.slice(0, LINE_CHARS);
  return text ? { at: turn.at, by: turn.role === "user" ? "you" : "agent", text } : undefined;
};

const newestIn = ({ key, path, size }: TranscriptRef, bytes: number): LatestMessage | undefined => {
  const { turns } = conversationOf({ key, path, since: size - bytes });
  const last = turns.findLast((turn) => isMessage(turn) && !!turn.text.trim());
  return last && lineOf(last);
};

// Read back from the end, since a long turn writes megabytes of tool calls after the last thing anybody said.
export const latestOf = (ref: TranscriptRef): LatestMessage | undefined => {
  const known = heard.get(ref.path);
  if (known?.size === ref.size) return known.latest;
  const windows = known?.latest ? WINDOWS.slice(0, 1) : WINDOWS;
  let latest: LatestMessage | undefined;
  for (const bytes of windows) latest ??= newestIn(ref, bytes);
  latest ??= known && known.size < ref.size ? known.latest : undefined;
  heard.set(ref.path, { size: ref.size, ...(latest ? { latest } : {}) });
  return latest;
};
