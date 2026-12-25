import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import type { ConversationTurn } from "./chat.ts";

const quiet = new Set<string>();

const isSilent = ({ attached, kind, role, text }: ConversationTurn): boolean =>
  role !== "assistant" ||
  kind === "thinking" ||
  (kind === "message" && !text && !attached?.length) ||
  text.trim() === MessageTool.DONE;

const heard = (key: string, turns: ConversationTurn[]): void => {
  for (const turn of turns) {
    const isOpening = turn.role === "user" && !turn.queued && !turn.joined;
    if (isOpening && QuoteReactions.isAlone(turn.text)) quiet.add(key);
    else if (isOpening || !isSilent(turn)) quiet.delete(key);
  }
};

/** Turns the user's reaction opened in which the agent did and said nothing, so their end is no news. */
export const QuietTurns = { has: (key: string): boolean => quiet.has(key), heard };
