import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import type { ConversationTurn } from "./chat.ts";

type Opening = "aside" | "nod" | "user";
type Quiet = Exclude<Opening, "user">;

const quiet = new Map<string, Quiet>();

const openingOf = ({ joined, kind, queued, role, text, via }: ConversationTurn): Opening | undefined => {
  if (via === "job" && kind === "note") return "aside";
  if (role !== "user" || queued) return undefined;
  if (via === "channel") return joined ? undefined : "aside";
  if (!QuoteReactions.isAlone(text)) return "user";
  return joined ? undefined : "nod";
};

const isHeard = ({ attached, kind, role, text }: ConversationTurn, by: Quiet): boolean => {
  if (role !== "assistant" || kind === "thinking") return false;
  if (kind === "message") return !!text || !!attached?.length;
  if (kind === "fault") return true;
  return by === "nod" && text.trim() !== MessageTool.DONE;
};

const heard = (key: string, turns: ConversationTurn[]): void => {
  for (const turn of turns) {
    const opening = openingOf(turn);
    const by = quiet.get(key);
    if (opening === "user" || (!opening && by && isHeard(turn, by))) quiet.delete(key);
    else if (opening) quiet.set(key, opening);
  }
};

export const QuietTurns = { heard, of: (key: string): Quiet | undefined => quiet.get(key), openingOf };
